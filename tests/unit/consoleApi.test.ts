// @vitest-environment node
import { EventEmitter } from "node:events";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  handleConsoleAuthRequest,
  handleConsolePortfolioRequest,
} from "../../api/_lib/console";
import { getGitHubTelemetryTargets } from "../../api/_lib/portfolio";

interface MockRes {
  res: ServerResponse;
  statusCode: number;
  headers: Record<string, string | string[]>;
  body: string;
}

function createMockRequest(options: {
  method: string;
  headers?: Record<string, string>;
  body?: unknown;
}): IncomingMessage & { body?: unknown } {
  const emitter = new EventEmitter() as IncomingMessage & {
    body?: unknown;
    socket: { remoteAddress?: string; encrypted?: boolean };
  };
  emitter.method = options.method;
  emitter.headers = options.headers ?? { host: "localhost:5173" };
  emitter.socket = { remoteAddress: "127.0.0.99", encrypted: false };
  if (options.body !== undefined) {
    emitter.body = options.body;
  }
  return emitter;
}

function createMockResponse(): MockRes {
  const state: MockRes = {
    res: null as unknown as ServerResponse,
    statusCode: 200,
    headers: {},
    body: "",
  };

  const res = {
    set statusCode(code: number) {
      state.statusCode = code;
    },
    get statusCode() {
      return state.statusCode;
    },
    setHeader(name: string, value: string | string[]) {
      state.headers[name.toLowerCase()] = value;
    },
    getHeader(name: string) {
      return state.headers[name.toLowerCase()];
    },
    end(chunk?: string | Buffer) {
      if (chunk) state.body += chunk.toString();
    },
  } as unknown as ServerResponse;

  state.res = res;
  return state;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Console API & GitHub Telemetry white-box tests", () => {
  const testEnv = {
    CONSOLE_PASSWORD: "super-secret-test-pw",
    CONSOLE_SESSION_SECRET: "session-signing-secret-test",
  };

  it("extracts GitHub telemetry targets from src/data/portfolio.json", () => {
    const targets = getGitHubTelemetryTargets();
    expect(targets.username).toBeTruthy();
    expect(targets.repos.length).toBeGreaterThan(0);
    expect(Object.keys(targets.projects).length).toBeGreaterThan(0);
  });

  it("reports auth status and enforces password, rate limit, origin, cookie, and logout", async () => {
    // 1. Unconfigured password -> 503 on POST, passwordConfigured: false on GET
    const unconfGet = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({ method: "GET" }),
      unconfGet.res,
      { mode: "local", env: {} },
    );
    expect(unconfGet.statusCode).toBe(200);
    expect(JSON.parse(unconfGet.body).passwordConfigured).toBe(false);

    const unconfPost = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({ method: "POST", body: { password: "x" } }),
      unconfPost.res,
      { mode: "local", env: {} },
    );
    expect(unconfPost.statusCode).toBe(503);

    // 2. Origin mismatch -> 403 CSRF protection
    const csrfRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "POST",
        headers: {
          host: "hetulmistry.tech",
          origin: "https://evil.example",
        },
        body: { password: testEnv.CONSOLE_PASSWORD },
      }),
      csrfRes.res,
      { mode: "local", env: testEnv },
    );
    expect(csrfRes.statusCode).toBe(403);

    // 3. Wrong password -> 401
    const badRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "POST",
        headers: {
          host: "localhost:5173",
          origin: "http://localhost:5173",
          "x-forwarded-for": "10.0.0.42",
        },
        body: { password: "wrong-password" },
      }),
      badRes.res,
      { mode: "local", env: testEnv },
    );
    expect(badRes.statusCode).toBe(401);

    // 4. Correct password -> 200 + HttpOnly cookie
    const okRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "POST",
        headers: {
          host: "localhost:5173",
          origin: "http://localhost:5173",
          "x-forwarded-for": "10.0.0.42",
        },
        body: { password: testEnv.CONSOLE_PASSWORD },
      }),
      okRes.res,
      { mode: "local", env: testEnv },
    );
    expect(okRes.statusCode).toBe(200);
    const cookieHeader = String(okRes.headers["set-cookie"]);
    expect(cookieHeader).toContain("hm_console_session=");
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=Strict");
    const sessionCookie = cookieHeader.split(";")[0]!;

    // 5. GET with session cookie -> authenticated: true
    const authedGet = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "GET",
        headers: { host: "localhost:5173", cookie: sessionCookie },
      }),
      authedGet.res,
      { mode: "local", env: testEnv },
    );
    expect(authedGet.statusCode).toBe(200);
    expect(JSON.parse(authedGet.body).authenticated).toBe(true);

    // 6. Rate limiting kicks in after 8 failed attempts for another IP
    for (let i = 0; i < 8; i++) {
      const failRes = createMockResponse();
      await handleConsoleAuthRequest(
        createMockRequest({
          method: "POST",
          headers: { "x-forwarded-for": "10.0.0.77" },
          body: { password: "wrong" },
        }),
        failRes.res,
        { mode: "local", env: testEnv },
      );
      expect(failRes.statusCode).toBe(401);
    }
    const lockedRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.77" },
        body: { password: testEnv.CONSOLE_PASSWORD },
      }),
      lockedRes.res,
      { mode: "local", env: testEnv },
    );
    expect(lockedRes.statusCode).toBe(429);
    expect(lockedRes.headers["retry-after"]).toBeTruthy();

    // 7. DELETE logout clears cookie; PATCH -> 405
    const delRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({ method: "DELETE" }),
      delRes.res,
      { mode: "local", env: testEnv },
    );
    expect(delRes.statusCode).toBe(200);
    expect(String(delRes.headers["set-cookie"])).toContain("Max-Age=0");

    const patchRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({ method: "PATCH" }),
      patchRes.res,
      { mode: "local", env: testEnv },
    );
    expect(patchRes.statusCode).toBe(405);
  });

  it("protects /api/console/portfolio with auth, schema validation, SHA conflict check, and safe save", async () => {
    // 1. Unauthenticated -> 401
    const unauthRes = createMockResponse();
    await handleConsolePortfolioRequest(
      createMockRequest({ method: "GET" }),
      unauthRes.res,
      { mode: "local", env: testEnv },
    );
    expect(unauthRes.statusCode).toBe(401);

    // Obtain valid session cookie
    const loginRes = createMockResponse();
    await handleConsoleAuthRequest(
      createMockRequest({
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.11" },
        body: { password: testEnv.CONSOLE_PASSWORD },
      }),
      loginRes.res,
      { mode: "local", env: testEnv },
    );
    const cookie = String(loginRes.headers["set-cookie"]).split(";")[0]!;

    // 2. Authenticated GET -> 200 with data + sha
    const getRes = createMockResponse();
    await handleConsolePortfolioRequest(
      createMockRequest({ method: "GET", headers: { cookie } }),
      getRes.res,
      { mode: "local", env: testEnv },
    );
    expect(getRes.statusCode).toBe(200);
    const loaded = JSON.parse(getRes.body) as {
      data: Record<string, unknown>;
      sha: string;
    };
    expect(loaded.sha).toMatch(/^[a-f0-9]{64}$/);

    // 3. Invalid PUT payload -> 400
    const badPut = createMockResponse();
    await handleConsolePortfolioRequest(
      createMockRequest({
        method: "PUT",
        headers: { host: "localhost:5173", origin: "http://localhost:5173", cookie },
        body: { data: { personal: {} }, sha: loaded.sha },
      }),
      badPut.res,
      { mode: "local", env: testEnv },
    );
    expect(badPut.statusCode).toBe(400);

    // 4. Stale SHA -> 409 conflict (never touches disk)
    const conflictPut = createMockResponse();
    await handleConsolePortfolioRequest(
      createMockRequest({
        method: "PUT",
        headers: { host: "localhost:5173", origin: "http://localhost:5173", cookie },
        body: { data: loaded.data, sha: "stale-sha-value" },
      }),
      conflictPut.res,
      { mode: "local", env: testEnv },
    );
    expect(conflictPut.statusCode).toBe(409);

    // 5. Valid PUT -> 200 (stub writeFileSync so portfolio.json on disk stays untouched)
    const writeSpy = vi
      .spyOn(fs, "writeFileSync")
      .mockImplementation(() => undefined);
    const validPut = createMockResponse();
    await handleConsolePortfolioRequest(
      createMockRequest({
        method: "PUT",
        headers: { host: "localhost:5173", origin: "http://localhost:5173", cookie },
        body: { data: loaded.data, sha: loaded.sha },
      }),
      validPut.res,
      { mode: "local", env: testEnv },
    );
    expect(validPut.statusCode).toBe(200);
    expect(writeSpy).toHaveBeenCalledWith(
      path.join(process.cwd(), "src", "data", "portfolio.json"),
      expect.any(String),
      "utf8",
    );
  });
});
