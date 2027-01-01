import { createHash } from "node:crypto";
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import vercelConfig from "../../vercel.json";

function headersFor(pathname: string) {
  const found: Record<string, string> = {};
  for (const { source, headers } of vercelConfig.headers) {
    if (!new RegExp(`^${source}$`).test(pathname)) continue;
    for (const { key, value } of headers) found[key] = value;
  }
  return found;
}

describe("security headers", () => {
  it.each(["/", "/projects", "/console", "/assets/index.js", "/api/console/auth"])("protects %s", (path) => {
    const headers = headersFor(path);
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy"]).not.toMatch(/script-src[^;]*'unsafe-/);
  });

  it("allows the inline theme script by its hash", () => {
    // If this fails, index.html's inline script changed: put the new hash in vercel.json.
    const html = fs.readFileSync("index.html", "utf8").replace(/\r\n/g, "\n");
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
    expect(headersFor("/")["Content-Security-Policy"]).toContain(`'sha256-${hash}'`);
  });

  it.each(["/playground-frame", "/playground-frame.html"])("isolates %s", (path) => {
    const headers = headersFor(path);
    expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(headers["Content-Security-Policy"]).toMatch(/^sandbox allow-scripts; default-src 'none'/);
  });
});
