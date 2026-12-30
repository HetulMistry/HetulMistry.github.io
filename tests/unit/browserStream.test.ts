// @vitest-environment node
import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startEgressProxy } from "../../server/browser/egress";
import { createBrowserServer, STREAM_PATH } from "../../server/browser/server";

describe("streamed browser: network boundary", () => {
  let proxy: Awaited<ReturnType<typeof startEgressProxy>>;
  let secret: http.Server;
  let reached = 0;

  beforeAll(async () => {
    proxy = await startEgressProxy();
    secret = http.createServer((_req, res) => {
      reached++;
      res.end("internal");
    });
    await new Promise<void>((done) => secret.listen(0, "127.0.0.1", done));
  });
  afterAll(() => {
    proxy.close();
    secret.close();
  });

  const tunnel = (target: string) =>
    new Promise<string>((resolve) => {
      const socket = net.connect(proxy.port, "127.0.0.1", () =>
        socket.write(`CONNECT ${target} HTTP/1.1\r\nHost: ${target}\r\n\r\n`),
      );
      let reply = "";
      socket.on("data", (chunk) => (reply += chunk));
      socket.on("close", () => resolve(reply.split("\r\n")[0]));
      socket.on("error", () => resolve("closed"));
    });

  it.each(["127.0.0.1:443", "[::1]:443", "169.254.169.254:80", "10.0.0.5:443", "localhost:443", "1.1.1.1:22"])(
    "never opens a tunnel to %s",
    async (target) => expect(await tunnel(target)).not.toContain("200"),
  );

  it("does not relay plain HTTP to this machine", async () => {
    const { port } = secret.address() as AddressInfo;
    for (const url of [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`, "http://localhost/"]) {
      const status = await new Promise<number>((resolve) =>
        http
          .get({ host: "127.0.0.1", port: proxy.port, path: url }, (res) => {
            res.resume();
            resolve(res.statusCode ?? 0);
          })
          .on("error", () => resolve(0)),
      );
      expect(status).toBeGreaterThanOrEqual(400);
    }
    expect(reached).toBe(0);
  });

  it("refuses pages of other sites and ignores other upgrades", () => {
    const stream = createBrowserServer({ allowOrigin: (origin) => origin === "https://hetulmistry.tech" });
    const replies: string[] = [];
    const socket = { end: (text: string) => replies.push(text) } as unknown as net.Socket;
    const request = (url: string, origin?: string) =>
      ({ url, headers: { origin }, socket: {} }) as unknown as http.IncomingMessage;
    expect(stream.handleUpgrade(request("/other"), socket, Buffer.alloc(0))).toBe(false);
    expect(stream.handleUpgrade(request(STREAM_PATH, "https://evil.example"), socket, Buffer.alloc(0))).toBe(true);
    expect(stream.handleUpgrade(request(STREAM_PATH), socket, Buffer.alloc(0))).toBe(true);
    expect(replies).toHaveLength(2);
    expect(replies.every((reply) => reply.includes("403"))).toBe(true);
  });
});
