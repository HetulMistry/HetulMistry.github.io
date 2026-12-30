import http from "node:http";
import net from "node:net";
import { isPublicAddress, safeLookup } from "../../api/_lib/browser.ts";

/**
 * Every byte the streamed Chromium sends goes through this proxy, which only
 * connects to public addresses. Filtering here rather than per page also covers
 * redirects, subresources, WebSockets and DNS rebinding: the address that was
 * checked is the address that gets connected to.
 */
export function startEgressProxy(): Promise<{ port: number; close: () => void }> {
  const connect = (host: string, port: number) =>
    net.connect({ host: host.replace(/^\[|\]$/g, ""), port, lookup: safeLookup });

  const server = http.createServer((req, res) => {
    let url: URL;
    try {
      url = new URL(req.url ?? "");
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (url.protocol !== "http:" || url.port || isPrivateLiteral(url.hostname)) {
      res.writeHead(403).end("Blocked");
      return;
    }
    const upstream = http.request(
      url,
      { method: req.method, headers: req.headers, lookup: safeLookup, agent: false },
      (reply) => {
        res.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  });

  server.on("connect", (req, client: net.Socket, head: Buffer) => {
    const match = /^(.+):(\d+)$/.exec(req.url ?? "");
    const port = Number(match?.[2]);
    if (!match || (port !== 443 && port !== 80) || isPrivateLiteral(match[1])) {
      client.end("HTTP/1.1 403 Forbidden\r\n\r\n");
      return;
    }
    const upstream = connect(match[1], port);
    upstream.once("connect", () => {
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if (head.length) upstream.write(head);
      upstream.pipe(client);
      client.pipe(upstream);
    });
    const close = () => {
      upstream.destroy();
      client.destroy();
    };
    upstream.on("error", close);
    client.on("error", close);
    upstream.on("close", close);
    client.on("close", close);
  });
  server.on("clientError", (_error, socket) => socket.destroy());

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.unref();
      resolve({
        port: (server.address() as net.AddressInfo).port,
        close: () => {
          server.close();
          server.closeAllConnections();
        },
      });
    });
  });
}

/** IP literals never reach the socket's lookup, so they are checked here. */
function isPrivateLiteral(host: string): boolean {
  const bare = host.replace(/^\[|\]$/g, "");
  return net.isIP(bare) !== 0 && !isPublicAddress(bare);
}
