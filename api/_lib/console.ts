import crypto from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import {
  validatePortfolioContent,
  type PortfolioContent,
} from "../../src/data/portfolioSchema.js";
import { ensureLocalEnvLoaded } from "./portfolio.js";

const SESSION_COOKIE_NAME = "hm_console_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 512 * 1024;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 8;
const PORTFOLIO_RELATIVE_PATH = "src/data/portfolio.json";

export type SyncMode = "local" | "github";

export interface ConsoleHandlerOptions {
  mode?: SyncMode;
  env?: Record<string, string | undefined>;
}

interface SessionPayload {
  sub: "owner";
  iat: number;
  exp: number;
}

interface GitHubCommitMeta {
  sha: string;
  message: string;
  date?: string;
  author?: string;
  url?: string;
}

const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getEnv(options?: ConsoleHandlerOptions): Record<string, string | undefined> {
  if (options?.env) return options.env;
  ensureLocalEnvLoaded();
  return process.env;
}

function resolveMode(options?: ConsoleHandlerOptions): SyncMode {
  if (options?.mode) return options.mode;
  const env = getEnv(options);
  if (env.CONSOLE_SYNC_MODE === "github") return "github";
  if (env.CONSOLE_SYNC_MODE === "local") return "local";
  if (env.VERCEL_ENV === "development") return "local";
  return env.VERCEL ? "github" : "local";
}

function getGitHubConfig(env: Record<string, string | undefined>) {
  const repoFromVercel =
    env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG
      ? `${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}`
      : undefined;

  return {
    token: env.GH_PAT?.trim() || undefined,
    repo: env.GITHUB_REPO?.trim() || repoFromVercel || "HetulMistry/HetulMistry.github.io",
    branch: env.GITHUB_BRANCH?.trim() || env.VERCEL_GIT_COMMIT_REF?.trim() || "main",
  };
}

function getSigningKey(env: Record<string, string | undefined>): Buffer | null {
  const explicitSecret = env.CONSOLE_SESSION_SECRET?.trim();
  if (explicitSecret) {
    return crypto.createHash("sha256").update(explicitSecret).digest();
  }
  const password = env.CONSOLE_PASSWORD;
  if (!password) return null;
  return crypto
    .createHmac("sha256", "hm-portfolio-console-session-v1")
    .update(password)
    .digest();
}

function sha256Digest(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function verifyPassword(input: string, expected: string): boolean {
  const a = sha256Digest(input);
  const b = sha256Digest(expected);
  return crypto.timingSafeEqual(a, b);
}

function signToken(payload: SessionPayload, key: Buffer): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyToken(token: string, key: Buffer): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac("sha256", key).update(encoded).digest();
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (providedSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (
      parsed.sub !== "owner" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: IncomingMessage, env: Record<string, string | undefined>): boolean {
  const proto = req.headers["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0]?.trim() === "https") {
    return true;
  }
  const socket = req.socket as { encrypted?: boolean } | undefined;
  if (socket?.encrypted) return true;
  return Boolean(env.VERCEL && env.VERCEL_ENV !== "development");
}

function buildSessionCookie(
  value: string,
  maxAgeSeconds: number,
  secure: boolean,
): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Strict",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) attrs.push("Secure");
  return attrs.join("; ");
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.end(JSON.stringify(body));
}

function isAllowedOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers["x-forwarded-host"] ?? req.headers.host) as
    | string
    | undefined;
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host.split(",")[0]?.trim();
  } catch {
    return false;
  }
}

async function readJsonBody(
  req: IncomingMessage & { body?: unknown },
): Promise<Record<string, unknown>> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      return JSON.parse(req.body) as Record<string, unknown>;
    }
    if (typeof req.body === "object" && req.body !== null) {
      return req.body as Record<string, unknown>;
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Request payload exceeds maximum allowed size."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          reject(new Error("Request body must be a JSON object."));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error("Malformed JSON request body."));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

function getClientKey(req: IncomingMessage): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]!.trim();
  }
  return req.socket?.remoteAddress || "local";
}

function checkRateLimit(clientKey: string): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  const entry = failedAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    failedAttempts.set(clientKey, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return;
  }
  entry.count += 1;
}

function clearFailedAttempts(clientKey: string): void {
  failedAttempts.delete(clientKey);
}

function isAuthenticated(
  req: IncomingMessage,
  env: Record<string, string | undefined>,
): boolean {
  const key = getSigningKey(env);
  if (!key) return false;
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return false;
  return verifyToken(rawToken, key) !== null;
}

function getLocalPortfolioPath(): string {
  return path.join(process.cwd(), "src", "data", "portfolio.json");
}

function computeFileSha(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function readPortfolioFromDisk(): {
  data: PortfolioContent;
  sha: string;
  filePath: string;
} {
  const filePath = getLocalPortfolioPath();
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw) as PortfolioContent;
  return {
    data: parsed,
    sha: computeFileSha(raw),
    filePath,
  };
}

function writePortfolioToDisk(
  content: PortfolioContent,
  expectedSha?: string,
): { sha: string } {
  const filePath = getLocalPortfolioPath();
  const currentRaw = fs.readFileSync(filePath, "utf8");
  const currentSha = computeFileSha(currentRaw);

  if (expectedSha && expectedSha !== currentSha) {
    const err = new Error(
      "portfolio.json changed on disk since you loaded it. Reload latest data and try again.",
    ) as Error & { statusCode?: number };
    err.statusCode = 409;
    throw err;
  }

  const formatted = `${JSON.stringify(content, null, 2)}\n`;
  fs.writeFileSync(filePath, formatted, "utf8");
  return { sha: computeFileSha(formatted) };
}

async function fetchPortfolioFromGitHub(config: {
  token?: string;
  repo: string;
  branch: string;
}): Promise<{
  data: PortfolioContent;
  sha: string;
  lastCommit?: GitHubCommitMeta;
}> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "HetulMistry-Portfolio-Console/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (config.token) {
    headers.Authorization = `Bearer ${config.token}`;
  }

  const contentsUrl = `https://api.github.com/repos/${config.repo}/contents/${PORTFOLIO_RELATIVE_PATH}?ref=${encodeURIComponent(config.branch)}`;
  const response = await fetch(contentsUrl, { headers, cache: "no-store" });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    const err = new Error(
      `Failed to read ${PORTFOLIO_RELATIVE_PATH} from GitHub (${response.status}): ${text || response.statusText}`,
    ) as Error & { statusCode?: number };
    err.statusCode = response.status === 404 ? 404 : 502;
    throw err;
  }

  const fileJson = (await response.json()) as {
    content?: string;
    encoding?: string;
    sha?: string;
  };

  if (!fileJson.content || !fileJson.sha) {
    throw new Error("Unexpected response from GitHub Contents API.");
  }

  const decoded = Buffer.from(
    fileJson.content.replace(/\n/g, ""),
    "base64",
  ).toString("utf8");
  const parsed = JSON.parse(decoded) as PortfolioContent;

  let lastCommit: GitHubCommitMeta | undefined;
  try {
    const commitsUrl = `https://api.github.com/repos/${config.repo}/commits?path=${PORTFOLIO_RELATIVE_PATH}&sha=${encodeURIComponent(config.branch)}&per_page=1`;
    const commitRes = await fetch(commitsUrl, { headers, cache: "no-store" });
    if (commitRes.ok) {
      const commits = (await commitRes.json()) as Array<{
        sha: string;
        html_url?: string;
        commit?: {
          message?: string;
          author?: { name?: string; date?: string };
        };
      }>;
      const latest = commits[0];
      if (latest) {
        lastCommit = {
          sha: latest.sha.slice(0, 7),
          message: latest.commit?.message?.split("\n")[0] ?? "",
          date: latest.commit?.author?.date,
          author: latest.commit?.author?.name,
          url: latest.html_url,
        };
      }
    }
  } catch {
    // Metadata fetch is non-critical.
  }

  return {
    data: parsed,
    sha: fileJson.sha,
    lastCommit,
  };
}

async function commitPortfolioToGitHub(params: {
  token?: string;
  repo: string;
  branch: string;
  content: PortfolioContent;
  sha?: string;
  commitMessage?: string;
}): Promise<{
  sha: string;
  commitSha: string;
  commitUrl?: string;
}> {
  if (!params.token) {
    const err = new Error(
      "GH_PAT is not configured on the server. Add a GitHub token with Contents: Read and write permission to save changes.",
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${params.token}`,
    "Content-Type": "application/json",
    "User-Agent": "HetulMistry-Portfolio-Console/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  let targetSha = params.sha;
  if (!targetSha) {
    const latest = await fetchPortfolioFromGitHub({
      token: params.token,
      repo: params.repo,
      branch: params.branch,
    });
    targetSha = latest.sha;
  }

  const formatted = `${JSON.stringify(params.content, null, 2)}\n`;
  const message =
    params.commitMessage?.trim() || "chore(content): update portfolio via console";

  const putUrl = `https://api.github.com/repos/${params.repo}/contents/${PORTFOLIO_RELATIVE_PATH}`;
  const response = await fetch(putUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message,
      content: Buffer.from(formatted, "utf8").toString("base64"),
      sha: targetSha,
      branch: params.branch,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    if (response.status === 401 || response.status === 403) {
      const err = new Error(
        `GitHub rejected the commit (${response.status}). Ensure GH_PAT has Contents: Read and write permission on ${params.repo}.`,
      ) as Error & { statusCode?: number };
      err.statusCode = response.status;
      throw err;
    }
    if (response.status === 409 || response.status === 422) {
      const err = new Error(
        "The repository file was updated elsewhere. Reload the latest data from GitHub before saving.",
      ) as Error & { statusCode?: number };
      err.statusCode = 409;
      throw err;
    }
    const err = new Error(
      payload.message || `GitHub commit failed (${response.status}).`,
    ) as Error & { statusCode?: number };
    err.statusCode = 502;
    throw err;
  }

  const result = (await response.json()) as {
    content?: { sha?: string };
    commit?: { sha?: string; html_url?: string };
  };

  return {
    sha: result.content?.sha ?? "",
    commitSha: result.commit?.sha?.slice(0, 7) ?? "",
    commitUrl: result.commit?.html_url,
  };
}

/**
 * Handles GET/POST/DELETE requests for `/api/console/auth`.
 */
export async function handleConsoleAuthRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  options?: ConsoleHandlerOptions,
): Promise<void> {
  const env = getEnv(options);
  const mode = resolveMode(options);
  const gh = getGitHubConfig(env);
  const password = env.CONSOLE_PASSWORD;
  const passwordConfigured = Boolean(password && password.length > 0);
  const secure = isHttpsRequest(req, env);

  if (req.method === "GET") {
    sendJson(res, 200, {
      authenticated: isAuthenticated(req, env),
      mode,
      passwordConfigured,
      githubConfigured: Boolean(gh.token),
      repo: gh.repo,
      branch: gh.branch,
    });
    return;
  }

  if (!isAllowedOrigin(req)) {
    sendJson(res, 403, { error: "Origin mismatch." });
    return;
  }

  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", buildSessionCookie("", 0, secure));
    sendJson(res, 200, { ok: true, authenticated: false });
    return;
  }

  if (req.method === "POST") {
    if (!passwordConfigured || !password) {
      sendJson(res, 503, {
        error:
          "CONSOLE_PASSWORD is not configured. Add CONSOLE_PASSWORD to your environment variables.",
      });
      return;
    }

    const clientKey = getClientKey(req);
    const rate = checkRateLimit(clientKey);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSec));
      sendJson(res, 429, {
        error: `Too many failed attempts. Try again in ${rate.retryAfterSec}s.`,
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : "Invalid request body.",
      });
      return;
    }

    const submitted = typeof body.password === "string" ? body.password : "";
    if (!submitted || !verifyPassword(submitted, password)) {
      recordFailedAttempt(clientKey);
      sendJson(res, 401, { error: "Invalid console password." });
      return;
    }

    clearFailedAttempts(clientKey);
    const key = getSigningKey(env);
    if (!key) {
      sendJson(res, 503, { error: "Console signing key unavailable." });
      return;
    }

    const now = Date.now();
    const token = signToken(
      { sub: "owner", iat: now, exp: now + SESSION_TTL_MS },
      key,
    );
    res.setHeader(
      "Set-Cookie",
      buildSessionCookie(token, Math.floor(SESSION_TTL_MS / 1000), secure),
    );
    sendJson(res, 200, {
      ok: true,
      authenticated: true,
      mode,
      githubConfigured: Boolean(gh.token),
      repo: gh.repo,
      branch: gh.branch,
    });
    return;
  }

  sendJson(res, 405, { error: "Method not allowed." });
}

/**
 * Handles authenticated GET/PUT requests for `/api/console/portfolio`.
 */
export async function handleConsolePortfolioRequest(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
  options?: ConsoleHandlerOptions,
): Promise<void> {
  const env = getEnv(options);
  const mode = resolveMode(options);
  const gh = getGitHubConfig(env);

  if (!isAuthenticated(req, env)) {
    sendJson(res, 401, { error: "Authentication required." });
    return;
  }

  if (req.method === "GET") {
    try {
      if (mode === "local") {
        const local = readPortfolioFromDisk();
        sendJson(res, 200, {
          mode,
          data: local.data,
          sha: local.sha,
          repo: gh.repo,
          branch: gh.branch,
        });
        return;
      }

      const remote = await fetchPortfolioFromGitHub(gh);
      sendJson(res, 200, {
        mode,
        data: remote.data,
        sha: remote.sha,
        repo: gh.repo,
        branch: gh.branch,
        lastCommit: remote.lastCommit,
      });
    } catch (err) {
      const status =
        typeof (err as { statusCode?: number }).statusCode === "number"
          ? (err as { statusCode: number }).statusCode
          : 500;
      sendJson(res, status, {
        error:
          err instanceof Error ? err.message : "Failed to load portfolio data.",
      });
    }
    return;
  }

  if (req.method === "PUT") {
    if (!isAllowedOrigin(req)) {
      sendJson(res, 403, { error: "Origin mismatch." });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : "Invalid request body.",
      });
      return;
    }

    const validation = validatePortfolioContent(body.data);
    if (!validation.ok) {
      sendJson(res, 400, {
        error: validation.errors[0] || "Validation failed.",
        errors: validation.errors,
      });
      return;
    }

    const expectedSha = typeof body.sha === "string" ? body.sha : undefined;
    const commitMessage =
      typeof body.commitMessage === "string" ? body.commitMessage : undefined;

    try {
      if (mode === "local") {
        const saved = writePortfolioToDisk(validation.data, expectedSha);
        sendJson(res, 200, {
          ok: true,
          mode,
          data: validation.data,
          sha: saved.sha,
          repo: gh.repo,
          branch: gh.branch,
        });
        return;
      }

      const committed = await commitPortfolioToGitHub({
        token: gh.token,
        repo: gh.repo,
        branch: gh.branch,
        content: validation.data,
        sha: expectedSha,
        commitMessage,
      });

      sendJson(res, 200, {
        ok: true,
        mode,
        data: validation.data,
        sha: committed.sha,
        commitSha: committed.commitSha,
        commitUrl: committed.commitUrl,
        repo: gh.repo,
        branch: gh.branch,
      });
    } catch (err) {
      const status =
        typeof (err as { statusCode?: number }).statusCode === "number"
          ? (err as { statusCode: number }).statusCode
          : 500;
      sendJson(res, status, {
        error:
          err instanceof Error ? err.message : "Failed to save portfolio data.",
      });
    }
    return;
  }

  sendJson(res, 405, { error: "Method not allowed." });
}
