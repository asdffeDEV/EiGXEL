import { type AddressInfo, type Server, type Socket, createServer } from "node:net";
import { afterEach, expect, it, vi } from "vitest";
import { type Db, createPool, pgDb } from "../src/db/db.ts";

const message = (type: string, body: Buffer) => {
  const head = Buffer.alloc(5);
  head.write(type);
  head.writeInt32BE(body.length + 4, 1);
  return Buffer.concat([head, body]);
};
const READY = message("Z", Buffer.from("I"));
const AUTH_OK = message("R", Buffer.alloc(4));

let server: Server;
let db: Db | undefined;
const sockets = new Set<Socket>();
/** PostgreSQL ปลอม: รับการเชื่อมต่อและ begin แล้วให้ onQuery ตัดสินคำสั่งถัดไป */
async function fakePostgres(onQuery: (socket: Socket) => void): Promise<string> {
  server = createServer((socket) => {
    sockets.add(socket);
    let started = false;
    socket.on("error", () => {});
    socket.on("data", (data) => {
      if (!started) { started = true; socket.write(Buffer.concat([AUTH_OK, READY])); return; }
      if (data.toString().includes("begin")) socket.write(Buffer.concat([message("C", Buffer.from("BEGIN\0")), READY]));
      else onQuery(socket);
    });
  }).listen(0);
  await new Promise((r) => server.once("listening", r));
  return `postgres://x@127.0.0.1:${(server.address() as AddressInfo).port}/x`;
}
afterEach(async () => {
  for (const socket of sockets) socket.destroy();
  sockets.clear();
  await db?.close();
  db = undefined;
  server.close();
  vi.restoreAllMocks();
});

it("ฐานข้อมูลหลุดกลาง transaction ได้ error ปกติ เซิร์ฟเวอร์ไม่ล่ม", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db = pgDb(createPool(await fakePostgres((socket) => socket.destroy())));
  await expect(db.transaction((tx) => tx.query("select 1"))).rejects.toThrow();
  // หลุดระหว่างคำสั่ง ขณะที่ไม่มีคำสั่งค้างอยู่
  await expect(db.transaction(async (tx) => {
    for (const socket of sockets) socket.destroy();
    await new Promise((r) => setTimeout(r, 50));
    await tx.query("select 1");
  })).rejects.toThrow();
});

it("ฐานข้อมูลเงียบไปโดยไม่ตัดสาย คำสั่งหมดเวลาเอง", async () => {
  const url = await fakePostgres(() => {});
  const pool = createPool(url);
  expect(pool.options).toMatchObject({ query_timeout: 10_000, keepAlive: true });
  await pool.end();
  db = pgDb(createPool(url, { query_timeout: 100 }));
  await expect(db.query("select 1")).rejects.toThrow("timeout");
});
