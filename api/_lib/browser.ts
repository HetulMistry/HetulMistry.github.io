import dns from "node:dns";
import type { IncomingMessage, ServerResponse } from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { Parser } from "htmlparser2";
import type { BrowserPolicy } from "../../src/lib/ide/browserPolicy.js";
import { loadBrowserPolicy } from "./browserPolicy.js";
import type { PageInfo, ReaderBlock, ReaderSpan } from "../../src/lib/ide/browserTypes";
export type { PageInfo, ReaderBlock, ReaderSpan } from "../../src/lib/ide/browserTypes";

/**
 * Backend for the IDE browser. It inspects a public page and says whether it
 * may be framed, plus a structured text version for sites that refuse framing.
 *
 * It never returns the page's HTML: relaying markup would turn the portfolio
 * domain into an open proxy that anyone could host a phishing page behind.
 */

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const MAX_BLOCKS = 500;
const MAX_TEXT = 120_000;
const RATE_LIMIT = 40;
const RATE_WINDOW_MS = 60_000;

export class BrowserError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/* ------------------------------- address safety ------------------------------ */

const blocked = new net.BlockList();
for (const [range, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(range, bits, "ipv4");
}
for (const [range, bits] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) {
  blocked.addSubnet(range, bits, "ipv6");
}
const globalV6 = new net.BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

/** True only for addresses on the public internet. */
export function isPublicAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  // Everything outside 2000::/3 is loopback, link-local, private, mapped IPv4…
  if (family === 6) {
    return globalV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
  }
  return false;
}

export function parseTarget(raw: string, { keepHash = false } = {}): URL {
  if (raw.length > 2048) throw new BrowserError(400, "That address is too long.");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BrowserError(400, "That is not a valid address.");
  }
  if (url.protocol === "http:") url = new URL(raw.trim().replace(/^http:/i, "https:"));
  if (url.protocol !== "https:") {
    throw new BrowserError(400, "Only web addresses can be opened.");
  }
  if (url.username || url.password) {
    throw new BrowserError(400, "Addresses with embedded credentials are not allowed.");
  }
  if (url.port) throw new BrowserError(400, "Only the standard HTTPS port is allowed.");

  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) ? !isPublicAddress(host) : !host.includes(".")) {
    throw new BrowserError(403, "Private network addresses cannot be opened.");
  }
  if (!keepHash) url.hash = "";
  return url;
}

/**
 * Validates inside the socket's own lookup, so the address that was checked is
 * the address that gets connected to (no DNS rebinding window).
 */
export const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(
        new BrowserError(403, "Private network addresses cannot be opened."),
        "",
        4,
      );
    }
    if (options.all) {
      (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, addresses);
    } else {
      callback(null, addresses[0].address, addresses[0].family);
    }
  });
};

/* ---------------------------------- fetching --------------------------------- */

interface RawResponse {
  status: number;
  headers: IncomingMessage["headers"];
  body: Buffer;
  truncated: boolean;
}

function requestOnce(url: URL, signal: AbortSignal): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: "GET",
        lookup: safeLookup,
        signal,
        agent: false,
        headers: {
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "en",
          "User-Agent": "Mozilla/5.0 (compatible; PageReader/1.0)",
        },
      },
      (res) => {
        const done = (body: Buffer, truncated: boolean) =>
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body, truncated });

        const type = res.headers["content-type"] ?? "";
        const isRedirect = (res.statusCode ?? 0) >= 300 && (res.statusCode ?? 0) < 400;
        if (isRedirect || !/^(text\/|application\/(xhtml|json|xml))/i.test(type)) {
          done(Buffer.alloc(0), false);
          res.destroy();
          return;
        }

        const encoding = res.headers["content-encoding"];
        const decoder =
          encoding === "gzip"
            ? zlib.createGunzip()
            : encoding === "br"
              ? zlib.createBrotliDecompress()
              : encoding === "deflate"
                ? zlib.createInflate()
                : null;
        const stream = decoder ? res.pipe(decoder) : res;

        // The cap counts decompressed bytes, so a zip bomb stops here too.
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          chunks.push(chunk);
          if (size > MAX_BYTES) {
            done(Buffer.concat(chunks).subarray(0, MAX_BYTES), true);
            stream.destroy();
            res.destroy();
          }
        });
        stream.on("end", () => done(Buffer.concat(chunks), false));
        stream.on("error", reject);
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end();
  });
}

function decodeBody(body: Buffer, contentType: string): string {
  const declared =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 2048).toString("latin1"))?.[1];
  try {
    return new TextDecoder(declared ?? "utf-8").decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

/* ------------------------------- framing policy ------------------------------ */

function sourceMatches(source: string, target: URL, embedder: URL): boolean {
  const s = source.toLowerCase();
  if (s === "'none'") return false;
  if (s === "*") return true;
  if (s === "'self'") return target.origin === embedder.origin;
  if (/^[a-z][a-z0-9+.-]*:$/.test(s)) return s === embedder.protocol;

  const m = /^(?:([a-z][a-z0-9+.-]*):\/\/)?([^/:]+)(?::(\*|\d+))?/.exec(s);
  if (!m) return false;
  const [, scheme, host, port] = m;
  const wantScheme = scheme ? `${scheme}:` : target.protocol;
  if (
    wantScheme !== embedder.protocol &&
    !(wantScheme === "http:" && embedder.protocol === "https:")
  ) {
    return false;
  }
  const hostOk = host.startsWith("*.")
    ? embedder.hostname.endsWith(host.slice(1))
    : host === embedder.hostname;
  const defaultPort = embedder.protocol === "https:" ? "443" : "80";
  const actualPort = embedder.port || defaultPort;
  return hostOk && (port === "*" || (port ?? defaultPort) === actualPort);
}

/** Applies the same rules a browser does: frame-ancestors wins over X-Frame-Options. */
export function framingPolicy(
  headers: Record<string, string | string[] | undefined>,
  target: URL,
  embedder: URL,
): { frameable: boolean; blockedBy?: string } {
  const csp = [headers["content-security-policy"] ?? []].flat().join(",");
  let sawAncestors = false;
  for (const policy of csp.split(",")) {
    for (const directive of policy.split(";")) {
      const [name, ...sources] = directive.trim().split(/\s+/);
      if (name?.toLowerCase() !== "frame-ancestors") continue;
      sawAncestors = true;
      if (!sources.some((s) => sourceMatches(s, target, embedder))) {
        return { frameable: false, blockedBy: "Content-Security-Policy: frame-ancestors" };
      }
    }
  }
  if (sawAncestors) return { frameable: true };

  const xfo = [headers["x-frame-options"] ?? []].flat().join(",").toLowerCase();
  const values = xfo.split(",").map((v) => v.trim());
  if (values.includes("deny")) {
    return { frameable: false, blockedBy: "X-Frame-Options: DENY" };
  }
  if (values.includes("sameorigin") && target.origin !== embedder.origin) {
    return { frameable: false, blockedBy: "X-Frame-Options: SAMEORIGIN" };
  }
  return { frameable: true };
}

/* ------------------------------- reader extraction --------------------------- */

const SKIP = new Set([
  "script", "style", "noscript", "template", "svg", "iframe", "object", "form",
  "button", "select", "nav", "aside", "footer", "dialog", "canvas", "video", "audio",
]);
const BREAKS = new Set([
  "p", "div", "section", "article", "main", "header", "ul", "ol", "li", "table", "tr",
  "blockquote", "figure", "figcaption", "dl", "dt", "dd", "pre", "hr", "br", "details",
  "summary", "h1", "h2", "h3", "h4", "h5", "h6",
]);

function safeHref(raw: string | undefined, base: URL): string | undefined {
  if (!raw || raw.startsWith("#")) return undefined;
  try {
    const url = new URL(raw, base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function extractReader(html: string, base: URL) {
  const all: { block: ReaderBlock; main: boolean }[] = [];
  let title = "";
  let description = "";
  let inTitle = false;
  let skip = 0;
  let mainDepth = 0;
  let pre = 0;
  let bold = 0;
  let code = 0;
  let quote = 0;
  let heading = 0;
  let item = false;
  let href: string | undefined;
  let spans: ReaderSpan[] = [];
  let textTotal = 0;
  let full = false;
  // What each open element changed, so closing restores exactly that.
  const stack: { name: string; skipped: boolean; main: boolean; prevHref?: string }[] = [];

  const push = (block: ReaderBlock) => {
    if (all.length >= MAX_BLOCKS * 2) full = true;
    else all.push({ block, main: mainDepth > 0 });
  };

  const flush = () => {
    const pending = spans;
    spans = [];
    if (pre > 0) {
      const text = pending.map((s) => s.text).join("").replace(/^\n+|\s+$/g, "");
      if (text) push({ type: "code", text });
      return;
    }
    if (pending.length > 0) {
      pending[0].text = pending[0].text.trimStart();
      pending[pending.length - 1].text = pending[pending.length - 1].text.trimEnd();
    }
    const kept = pending.filter((s) => s.text);
    if (!kept.some((s) => s.text.trim())) return;
    if (heading > 0) push({ type: "heading", level: heading, spans: kept });
    else push({ type: item ? "item" : quote > 0 ? "quote" : "text", spans: kept });
  };

  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === "title" && !title) inTitle = true;
        if (name === "meta" && !description) {
          const key = (attrs.name ?? attrs.property ?? "").toLowerCase();
          if (key === "description" || key === "og:description") {
            description = (attrs.content ?? "").trim().slice(0, 400);
          }
        }

        const skipped =
          SKIP.has(name) ||
          (name === "header" && mainDepth === 0) ||
          "hidden" in attrs ||
          attrs["aria-hidden"] === "true" ||
          attrs.role === "navigation";
        const main = name === "main" || name === "article" || attrs.role === "main";
        stack.push({ name, skipped, main, prevHref: href });
        if (skipped) skip++;
        if (skip > 0) return;

        if (BREAKS.has(name) && !(name === "br" && pre > 0)) flush();
        if (main) mainDepth++;
        if (name === "br" && pre > 0) spans.push({ text: "\n" });
        if (name === "pre") pre++;
        if (name === "b" || name === "strong") bold++;
        if (name === "code" || name === "kbd") code++;
        if (name === "blockquote") quote++;
        if (name === "li") item = true;
        if (/^h[1-6]$/.test(name)) heading = Number(name[1]);
        if (name === "a") href = safeHref(attrs.href, base);
        if ((name === "td" || name === "th") && spans.length > 0) spans.push({ text: "  " });
        if (name === "img") {
          const src = safeHref(attrs.src ?? attrs["data-src"], base);
          const tiny = Number(attrs.width) > 0 && Number(attrs.width) < 64;
          if (src?.startsWith("https:") && !tiny) {
            flush();
            push({ type: "image", src, alt: (attrs.alt ?? "").slice(0, 200) });
          }
        }
      },
      ontext(raw) {
        if (inTitle) {
          title += raw;
          return;
        }
        if (skip > 0 || full) return;
        const text = pre > 0 ? raw : raw.replace(/\s+/g, " ");
        if (!text) return;
        textTotal += text.length;
        if (textTotal > MAX_TEXT) {
          full = true;
          return;
        }
        const last = spans[spans.length - 1];
        const isBold = bold > 0;
        const isCode = code > 0 && pre === 0;
        if (last && last.href === href && !!last.bold === isBold && !!last.code === isCode) {
          last.text += text;
        } else {
          spans.push({
            text,
            ...(href ? { href } : {}),
            ...(isBold ? { bold: true } : {}),
            ...(isCode ? { code: true } : {}),
          });
        }
      },
      onclosetag(name) {
        if (name === "title") inTitle = false;
        const open = stack.pop();
        if (!open) return;
        if (skip === 0) {
          if (BREAKS.has(name) && name !== "br") flush();
          if (open.main) mainDepth--;
          if (name === "pre") pre--;
          if (name === "b" || name === "strong") bold--;
          if (name === "code" || name === "kbd") code--;
          if (name === "blockquote") quote--;
          if (name === "li") item = false;
          if (/^h[1-6]$/.test(name)) heading = 0;
          if (name === "a") href = open.prevHref;
        }
        if (open.skipped) skip--;
      },
    },
    { decodeEntities: true, lowerCaseTags: true },
  );
  parser.write(html);
  parser.end();
  flush();

  const size = (list: typeof all) =>
    list.reduce(
      (n, { block }) =>
        n + ("spans" in block ? block.spans.reduce((m, s) => m + s.text.length, 0) : 0),
      0,
    );
  // Prefer the page's own <main>/<article>, unless it is nearly empty.
  const main = all.filter((b) => b.main);
  const chosen = size(main) > 200 ? main : all;
  return {
    title: title.replace(/\s+/g, " ").trim().slice(0, 200),
    description,
    blocks: chosen.slice(0, MAX_BLOCKS).map((b) => b.block),
    truncated: full || chosen.length > MAX_BLOCKS,
  };
}

/* ---------------------------------- public API ------------------------------- */

const HIDDEN_HEADERS = new Set(["set-cookie", "set-cookie2"]);

export async function inspectPage(
  raw: string,
  embedder: URL,
  policy: BrowserPolicy = loadBrowserPolicy(),
): Promise<PageInfo> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const start = parseTarget(raw);
  let url = start;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    // Checked on every hop, so an allowed site cannot redirect to another one.
    const refused = policy.check(url.href);
    if (refused) throw new BrowserError(403, refused);
    const res = await requestOnce(url, signal);
    const location = res.headers.location;
    if (res.status >= 300 && res.status < 400 && location) {
      url = parseTarget(new URL(location, url).href);
      continue;
    }

    const contentType = String(res.headers["content-type"] ?? "");
    const body = decodeBody(res.body, contentType);
    const isHtml = /html/i.test(contentType);
    const reader = isHtml
      ? extractReader(body, url)
      : {
          title: "",
          description: "",
          blocks: body.trim()
            ? [{ type: "code" as const, text: body.slice(0, MAX_TEXT) }]
            : [],
          truncated: body.length > MAX_TEXT,
        };

    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(res.headers)) {
      if (value === undefined || HIDDEN_HEADERS.has(key)) continue;
      headers[key] = [value].flat().join(", ").slice(0, 600);
    }

    return {
      url: url.href,
      status: res.status,
      redirected: url.href !== start.href,
      headers,
      contentType,
      ...reader,
      title: reader.title || url.hostname,
      truncated: reader.truncated || res.truncated,
      ...framingPolicy(res.headers, url, embedder),
    };
  }
  throw new BrowserError(502, "That site redirected too many times.");
}

const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
  }
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

/** Only this site's own pages may use the endpoint. */
function isSameSiteRequest(req: IncomingMessage, host: string): boolean {
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite) return fetchSite === "same-origin";
  try {
    return new URL(String(req.headers.referer ?? "")).host === host;
  } catch {
    return false;
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown, cache = "no-store") {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}

export async function handleBrowserPageRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== "GET") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }
  const host = String(req.headers.host ?? "localhost");
  if (!isSameSiteRequest(req, host)) {
    sendJson(res, 403, { error: "This endpoint only serves the portfolio's own browser." });
    return;
  }
  // Vercel overwrites x-real-ip, so visitors cannot spoof it there.
  const ip = String(req.headers["x-real-ip"] ?? req.socket?.remoteAddress ?? "unknown");
  if (rateLimited(ip)) {
    sendJson(res, 429, { error: "Too many pages in a short time. Try again in a minute." });
    return;
  }

  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  try {
    const target = new URL(req.url ?? "/", "http://internal").searchParams.get("url") ?? "";
    const page = await inspectPage(target, new URL(`${local ? "http" : "https"}://${host}`));
    sendJson(
      res,
      200,
      page,
      page.status < 400
        ? "public, max-age=60, s-maxage=600, stale-while-revalidate=3600"
        : "no-store",
    );
  } catch (error) {
    if (error instanceof BrowserError) {
      sendJson(res, error.status, { error: error.message });
      return;
    }
    const code = (error as NodeJS.ErrnoException)?.code;
    const name = (error as Error)?.name;
    if (name === "TimeoutError" || name === "AbortError" || code === "ABORT_ERR") {
      sendJson(res, 504, { error: "That site took too long to answer." });
    } else if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
      sendJson(res, 502, { error: "No site was found at that address." });
    } else {
      sendJson(res, 502, { error: "That site could not be reached." });
    }
  }
}
