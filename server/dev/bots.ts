// วัดเซิร์ฟเวอร์ด้วยบอตที่เดินและสู้ในทุ่ง: npm run bots [จำนวน] [วินาที]
// เปิดเซิร์ฟเวอร์ชั่วคราวกับฐานข้อมูลในหน่วยความจำ ไม่แตะข้อมูลใน .data/
import { fork } from "node:child_process";
import type { AddressInfo, Socket } from "node:net";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { ColyseusSDK } from "@colyseus/sdk";
import { GAME_VERSION, MONSTERS, ZONES } from "@mmo/shared";
import { createGameServer, startTown } from "../src/app.ts";
import { Accounts } from "../src/auth/accounts.ts";
import { PgCharacterRepo } from "../src/characters/repo.ts";
import { CharacterSaver } from "../src/characters/saver.ts";
import { openMemoryDb } from "../src/db/db.ts";
import { migrate } from "../src/db/migrate.ts";
import { ZoneRoom } from "../src/rooms/ZoneRoom.ts";

const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.floor(values.length * p)] ?? 0;

async function bot(url: string, token: string, index: number) {
  const room = await new ColyseusSDK(url, { headers: { cookie: `sid=${token}` } }).join<any>("field", { v: GAME_VERSION });
  for (const type of ["fx", "chat"]) room.onMessage(type, () => {});
  let seq = 0;
  setInterval(() => {
    const me = room.state?.players?.get(room.sessionId);
    if (!me) return;
    const monsters = [...room.state.monsters.values()].sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
    const target = monsters[index % 3];
    if (!target) return;
    const [dx, dy] = [target.x - me.x, target.y - me.y];
    const angle = Math.atan2(dy, dx);
    if (Math.hypot(dx, dy) > 20) room.send("move", { seq: ++seq, dx: Math.abs(dx) > 4 ? Math.sign(dx) : 0, dy: Math.abs(dy) > 4 ? Math.sign(dy) : 0 });
    if (seq % 2 === 0) room.send("aim", { angle, attacking: true });
    if (Math.random() < 0.02) room.send("skill", { slot: Math.random() < 0.5 ? 1 : 3, angle });
  }, 50);
}

async function main(count: number, seconds: number) {
  const db = await openMemoryDb();
  await migrate(db);
  const accounts = new Accounts(db);
  const server = createGameServer({ db, accounts, saver: new CharacterSaver(new PgCharacterRepo(db)), config: { port: 0, production: false } }, { gracefullyShutdown: false });

  const ticks: number[] = [];
  const room = ZoneRoom.prototype as unknown as { tick(): void };
  const { tick } = room;
  room.tick = function (this: ZoneRoom) {
    const start = performance.now();
    tick.call(this);
    if (this.map.id === "field") ticks.push(performance.now() - start);
  };
  const sockets = new Set<Socket>();
  await server.listen(0);
  server.transport.server!.on("connection", (socket: Socket) => sockets.add(socket));
  await startTown();
  await ZoneRoom.world.ensureZone("field");

  const tokens: string[] = [];
  for (let i = 0; i < count; i++) {
    const { token, user } = await accounts.register(`bot${i}`, "password1");
    const area = ZONES.field.spawns[i % ZONES.field.spawns.length]!;
    await db.query("update characters set zone = 'field', level = 10, x = $2, y = $3 where account_id = $1", [user.accountId, (area.x + 5.5) * 16, (area.y + 5.5) * 16]);
    tokens.push(token);
  }
  const { port } = server.transport.server!.address() as AddressInfo;
  const clients = fork(fileURLToPath(import.meta.url), ["--clients", `http://127.0.0.1:${port}`, ...tokens]);

  const field = () => ZoneRoom.world.rooms.get("field")!;
  while (field().seats.size < count) await new Promise((r) => setTimeout(r, 200));
  await new Promise((r) => setTimeout(r, 3000));
  ticks.length = 0;
  const bytes = () => [...sockets].reduce((sum, s) => sum + s.bytesWritten, 0);
  const before = bytes();
  const delay = monitorEventLoopDelay({ resolution: 5 });
  delay.enable();
  const memory: number[] = [];
  let players = 0;
  for (let s = 0; s < seconds; s++) {
    await new Promise((r) => setTimeout(r, 1000));
    players += field().seats.size;
    // ให้บอตอยู่ครบตลอดการวัด
    for (const { fighter } of field().seats.values()) if (!fighter.dead) fighter.hp = fighter.stats.hp;
    if (s % 5 === 0) memory.push(Math.round(process.memoryUsage().heapUsed / 1e6));
  }
  const kinds = [...field().combat.monsters.values()].reduce<Record<string, number>>((all, m) => ({ ...all, [MONSTERS[m.kind].name]: (all[MONSTERS[m.kind].name] ?? 0) + 1 }), {});
  console.log(`ผู้เล่นเฉลี่ย ${(players / seconds).toFixed(1)} คน, ${ticks.length} tick, มอนสเตอร์ตอนจบ`, kinds);
  console.log(`เวลาต่อ tick: p50 ${percentile(ticks, 0.5).toFixed(2)} ms, p99 ${percentile(ticks, 0.99).toFixed(2)} ms, สูงสุด ${Math.max(...ticks).toFixed(2)} ms`);
  console.log(`event loop ช้ากว่ากำหนด p99 ${(delay.percentile(99) / 1e6 - 5).toFixed(1)} ms`);
  console.log(`ข้อมูลออก ${((bytes() - before) / players / 1024).toFixed(1)} KB ต่อวินาทีต่อคน`);
  console.log(`หน่วยความจำ heap ทุก 5 วินาที (MB): ${memory.join(" ")}`);
  clients.kill();
  process.exit(0);
}

if (process.argv[2] === "--clients") {
  const [url, ...tokens] = process.argv.slice(3);
  await Promise.all(tokens.map((token, i) => bot(url!, token, i)));
} else {
  await main(Number(process.argv[2] ?? 20), Number(process.argv[3] ?? 45));
}
