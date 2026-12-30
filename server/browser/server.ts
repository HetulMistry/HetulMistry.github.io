import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { chromium, type Browser } from "playwright-core";
import { WebSocketServer } from "ws";
import { loadBrowserPolicy } from "../../api/_lib/browserPolicy.ts";
import type { BrowserPolicy } from "../../src/lib/ide/browserPolicy.ts";
import { startEgressProxy } from "./egress.ts";
import { BrowserSession } from "./session.ts";

export const STREAM_PATH = "/browser-stream";

export interface BrowserServerOptions {
  /** Origins whose pages may connect. */
  allowOrigin: (origin: string) => boolean;
  maxSessions?: number;
  maxPerAddress?: number;
  lifetimeMs?: number;
  /** Sessions one address may start in an hour. */
  maxPerHour?: number;
  /** What may be opened. Defaults to the projects in portfolio.json. */
  policy?: () => BrowserPolicy;
  /** Behind a reverse proxy that sets X-Forwarded-For. */
  trustProxy?: boolean;
}

function findChromium(): string | undefined {
  return [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((path) => path && fs.existsSync(path));
}

/** Streams real Chromium tabs over WebSockets, one private context per visitor. */
export function createBrowserServer({
  allowOrigin,
  maxSessions = 4,
  maxPerAddress = 2,
  lifetimeMs = 10 * 60_000,
  maxPerHour = 20,
  policy = loadBrowserPolicy,
  trustProxy = false,
}: BrowserServerOptions) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const perAddress = new Map<string, number>();
  const recent = new Map<string, number[]>();
  const startedLastHour = (address: string) => {
    const since = Date.now() - 3_600_000;
    for (const [key, times] of recent) {
      const kept = times.filter((at) => at > since);
      if (kept.length) recent.set(key, kept);
      else recent.delete(key);
    }
    return recent.get(address) ?? [];
  };
  let active = 0;
  let running: Promise<{ browser: Browser; stop: () => Promise<void> }> | null = null;
  let shutdown: NodeJS.Timeout | undefined;

  async function launch() {
    const proxy = await startEgressProxy();
    try {
      const browser = await chromium.launch({
        executablePath: findChromium(),
        headless: true,
        chromiumSandbox: true,
        proxy: { server: `http://127.0.0.1:${proxy.port}` },
        args: [
          // Even loopback goes through the proxy, which refuses it.
          "--proxy-bypass-list=<-loopback>",
          "--disable-quic",
          "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
          "--mute-audio",
        ],
        ignoreDefaultArgs: ["--hide-scrollbars"],
      });
      const stop = async () => {
        running = null;
        proxy.close();
        await browser.close().catch(() => {});
      };
      browser.on("disconnected", () => {
        running = null;
        proxy.close();
      });
      return { browser, stop };
    } catch (error) {
      proxy.close();
      running = null;
      throw error;
    }
  }

  function upgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    if (!allowOrigin(String(req.headers.origin ?? ""))) {
      socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",").pop()?.trim();
    const address = (trustProxy && forwarded) || req.socket.remoteAddress || "unknown";

    sockets.handleUpgrade(req, socket, head, (ws) => {
      const mine = perAddress.get(address) ?? 0;
      if (active >= maxSessions || mine >= maxPerAddress) {
        ws.send(JSON.stringify({ type: "ended", reason: "busy" }));
        ws.close();
        return;
      }
      const started = startedLastHour(address);
      if (started.length >= maxPerHour) {
        ws.send(JSON.stringify({ type: "ended", reason: "limited" }));
        ws.close();
        return;
      }
      recent.set(address, [...started, Date.now()]);
      active++;
      perAddress.set(address, mine + 1);
      clearTimeout(shutdown);
      ws.once("close", () => {
        active--;
        const left = (perAddress.get(address) ?? 1) - 1;
        if (left > 0) perAddress.set(address, left);
        else perAddress.delete(address);
        // Nobody is browsing, so give the memory back.
        if (active === 0) {
          shutdown = setTimeout(() => void running?.then((r) => r.stop()), 60_000);
          shutdown.unref();
        }
      });

      running ??= launch();
      running
        .then(async ({ browser }) => {
          if (ws.readyState !== ws.OPEN) return;
          await BrowserSession.start(browser, ws, lifetimeMs, policy());
        })
        .catch((error: unknown) => {
          console.error("[browser] Chromium did not start:", error);
          ws.send(JSON.stringify({ type: "ended", reason: "crashed" }));
          ws.close();
        });
    });
  }

  return {
    /** Handles an HTTP upgrade when it is ours. */
    handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
      if (req.url?.split("?")[0] !== STREAM_PATH) return false;
      upgrade(req, socket, head);
      return true;
    },
    async close() {
      sockets.clients.forEach((ws) => ws.close());
      clearTimeout(shutdown);
      await running?.then((r) => r.stop()).catch(() => {});
    },
  };
}
