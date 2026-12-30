// @vitest-environment node
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it } from "vitest";
import {
  extractReader,
  framingPolicy,
  handleBrowserPageRequest,
  isPublicAddress,
  parseTarget,
} from "../../api/_lib/browser";

const site = new URL("https://hetulmistry.tech");
const target = new URL("https://example.com/docs/");

async function call(url: string, headers: Record<string, string>, method = "GET") {
  const req = Object.assign(new EventEmitter(), {
    method,
    url,
    headers: { host: "hetulmistry.tech", ...headers },
    socket: { remoteAddress: "203.0.113.9" },
  }) as unknown as IncomingMessage;
  const out = { status: 0, body: "", headers: {} as Record<string, string> };
  const res = {
    set statusCode(code: number) {
      out.status = code;
    },
    setHeader: (k: string, v: string) => {
      out.headers[k.toLowerCase()] = v;
    },
    end: (body: string) => {
      out.body = body;
    },
  } as unknown as ServerResponse;
  await handleBrowserPageRequest(req, res);
  return out;
}

describe("IDE browser: address safety", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1",
    "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1",
    "64:ff9b::7f00:1", "2002:7f00:1::", "not-an-ip",
  ])("treats %s as private", (ip) => expect(isPublicAddress(ip)).toBe(false));

  it.each(["1.1.1.1", "140.82.112.3", "2606:4700:4700::1111"])("treats %s as public", (ip) =>
    expect(isPublicAddress(ip)).toBe(true),
  );

  it.each([
    "https://127.0.0.1/", "https://2130706433/", "https://0x7f.1/", "https://[::1]/",
    "https://localhost/", "https://intranet/", "file:///etc/passwd", "javascript:alert(1)",
    "https://user:pass@example.com/", "https://example.com:8443/", "nonsense",
  ])("refuses %s", (url) => expect(() => parseTarget(url)).toThrow());

  it("upgrades http and drops the fragment", () => {
    expect(parseTarget("http://example.com/a#b").href).toBe("https://example.com/a");
  });
});

describe("IDE browser: framing policy", () => {
  const check = (headers: Record<string, string>) => framingPolicy(headers, target, site).frameable;

  it("allows pages without framing headers", () => expect(check({})).toBe(true));

  it("honours X-Frame-Options", () => {
    expect(check({ "x-frame-options": "DENY" })).toBe(false);
    expect(check({ "x-frame-options": "sameorigin" })).toBe(false);
  });

  it("honours frame-ancestors, which overrides X-Frame-Options", () => {
    const csp = (v: string) => ({ "content-security-policy": `default-src *; frame-ancestors ${v}` });
    expect(check(csp("'none'"))).toBe(false);
    expect(check(csp("'self'"))).toBe(false);
    expect(check(csp("https://other.dev"))).toBe(false);
    expect(check(csp("https://hetulmistry.tech"))).toBe(true);
    expect(check({ ...csp("*"), "x-frame-options": "DENY" })).toBe(true);
    // A wildcard covers subdomains, not the bare domain.
    expect(check(csp("https://*.hetulmistry.tech"))).toBe(false);
  });

  it("requires every policy to agree", () => {
    expect(
      check({ "content-security-policy": "frame-ancestors *, frame-ancestors 'none'" }),
    ).toBe(false);
  });
});

describe("IDE browser: reader extraction", () => {
  const filler = "Readable paragraph text. ".repeat(12);

  it("keeps the article and drops scripts, navigation and hidden text", () => {
    const { title, blocks } = extractReader(
      `<title> My  Page </title><nav><a href="/x">Menu</a></nav>
       <main><h1>Hello</h1><p>${filler}<a href="next">Next</a></p>
       <script>steal()</script><p hidden>secret</p><ul><li>One</li></ul>
       <pre>a\n  b</pre><img src="/pic.png" alt="Pic"></main><footer>Legal</footer>`,
      target,
    );
    expect(title).toBe("My Page");
    expect(blocks.map((b) => b.type)).toEqual(["heading", "text", "item", "code", "image"]);
    expect(JSON.stringify(blocks)).toContain('"href":"https://example.com/docs/next"');
    expect(JSON.stringify(blocks)).not.toMatch(/Menu|steal|secret|Legal/);
    expect(blocks[3]).toEqual({ type: "code", text: "a\n  b" });
  });

  it("drops script links and non-HTTPS images", () => {
    const { blocks } = extractReader(
      `<p><a href="javascript:alert(1)">bad</a></p><img src="data:image/png;base64,AA">`,
      target,
    );
    expect(blocks).toEqual([{ type: "text", spans: [{ text: "bad" }] }]);
  });

  it("caps very long pages", () => {
    const { blocks, truncated } = extractReader("<p>x</p>".repeat(5000), target);
    expect(blocks.length).toBeLessThanOrEqual(500);
    expect(truncated).toBe(true);
  });
});

describe("IDE browser: endpoint", () => {
  const path = (u: string) => `/api/browser/page?url=${encodeURIComponent(u)}`;

  it("only serves the portfolio's own pages", async () => {
    expect((await call(path("https://example.com"), {})).status).toBe(403);
    expect((await call(path("https://example.com"), { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await call(path("https://example.com"), {}, "POST")).status).toBe(405);
  });

  it("reports unsafe addresses without fetching, then rate limits", async () => {
    const own = { "sec-fetch-site": "same-origin", "x-real-ip": "198.51.100.7" };
    const first = await call(path("https://169.254.169.254/"), own);
    expect(first.status).toBe(403);
    expect(first.headers["cache-control"]).toBe("no-store");
    let last = first;
    for (let i = 0; i < 45; i++) last = await call(path("https://localhost/"), own);
    expect(last.status).toBe(429);
  });
});
