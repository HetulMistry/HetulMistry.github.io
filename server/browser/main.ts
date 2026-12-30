/**
 * Runs the streamed browser on its own, for a host that can keep a process
 * alive (Vercel functions cannot). Point the site at it by building with
 * VITE_BROWSER_STREAM_URL=wss://your-host/browser-stream
 *
 *   ALLOWED_ORIGINS=https://hetulmistry.tech node server/browser/main.ts
 */
import http from "node:http";
import { createBrowserServer } from "./server.ts";

const allowed = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
if (allowed.length === 0) {
  console.error("Set ALLOWED_ORIGINS to the site that embeds this browser.");
  process.exit(1);
}

const browser = createBrowserServer({
  allowOrigin: (origin) => allowed.includes(origin),
  maxSessions: Number(process.env.MAX_SESSIONS) || 4,
  trustProxy: process.env.TRUST_PROXY === "1",
});
const server = http.createServer((req, res) => {
  res.writeHead(req.url === "/health" ? 200 : 404).end();
});
server.on("upgrade", (req, socket, head) => {
  if (!browser.handleUpgrade(req, socket, head)) socket.destroy();
});
server.listen(Number(process.env.PORT) || 8787, process.env.HOST ?? "127.0.0.1", () => {
  console.log("Browser stream listening on", server.address());
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => void browser.close().finally(() => process.exit(0)));
}
