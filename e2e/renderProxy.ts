import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket, WebSocketServer } from "ws";

/** พร็อกซีเลียนแบบ Render: ส่งทุกอย่างผ่าน แต่ไม่บอกเบราว์เซอร์เมื่อเซิร์ฟเวอร์ปิด WebSocket */
export async function startRenderProxy(target: number): Promise<{ url: string; stop(): void }> {
  const server = http.createServer((request, response) => {
    const { url: path, method, headers } = request;
    const forward = http.request({ port: target, path, method, headers }, (answer) => {
      response.writeHead(answer.statusCode!, answer.headers);
      answer.pipe(response);
    });
    forward.on("error", () => response.destroy());
    request.pipe(forward);
  });
  new WebSocketServer({ server }).on("connection", (browser, request) => {
    const game = new WebSocket(`ws://localhost:${target}${request.url}`, { headers: { cookie: request.headers.cookie ?? "" } });
    const early: Buffer[] = [];
    browser.on("message", (data: Buffer) => { if (game.readyState === WebSocket.OPEN) game.send(data); else early.push(data); });
    browser.on("close", () => game.close());
    game.on("open", () => { for (const data of early) game.send(data); });
    game.on("message", (data) => browser.send(data));
    game.on("error", () => {});
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    stop: () => { server.close(); server.closeAllConnections(); },
  };
}
