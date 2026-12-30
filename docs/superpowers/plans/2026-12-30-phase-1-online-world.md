# ช่วงที่ 1: โลกออนไลน์ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บเกมที่สมัคร ล็อกอิน เดินในเมือง เห็นผู้เล่นอื่น แชต และกลับมายืนที่เดิมได้ รันจริงบน Render

**Architecture:** npm workspaces 3 ส่วนคือ `shared` (กติกาที่ใช้ร่วมกัน), `server` (Colyseus + Express) และ `client` (Phaser + DOM UI) เซิร์ฟเวอร์ตัวเดียวเสิร์ฟหน้าเว็บ, API และ WebSocket เซิร์ฟเวอร์ตัดสินตำแหน่ง ส่วนไคลเอนต์เดินล่วงหน้าด้วยฟังก์ชัน `stepMove` ตัวเดียวกันแล้วปรับตามเซิร์ฟเวอร์

**Tech Stack:** Node 22, TypeScript 7.1, Colyseus 0.18, @colyseus/schema 5, Express 5, Phaser 4.3, Vite 8, pg 8, PGlite 0.6, zod 4, tsx 4, Vitest 5, Playwright 1.66

**Spec:** `docs/superpowers/specs/2026-12-30-web-mmorpg-design.md`

**นอกขอบเขตช่วงนี้:** มอนสเตอร์ ค่าพลัง เลเวล ของ ร้านค้า ประตูไปพื้นที่อื่น และการเลือกอาชีพ (ทุกคนเป็นนักดาบ)

## Global Constraints

- ชื่อ 3-16 ตัว (ไทย อังกฤษ ตัวเลข) ห้ามซ้ำ รหัสผ่านอย่างน้อย 8 ตัว (จำกัดบนที่ 128)
- รหัสผ่านแฮชด้วย scrypt พร้อม salt; เซสชันเป็นโทเคนสุ่มอายุ 30 วันใน cookie HttpOnly; ฐานข้อมูลเก็บเฉพาะแฮชของโทเคน
- ห้ามเขียนรหัสผ่าน โทเคน หรือ `DATABASE_URL` ลง log
- เซิร์ฟเวอร์คำนวณ 20 ครั้งต่อวินาที ไคลเอนต์ส่งแค่ทิศทาง ไม่ส่งตำแหน่ง
- แชตไม่เกิน 200 ตัวอักษร, 1 ข้อความต่อวินาที, ไม่เก็บลงฐานข้อมูล, แสดงเป็นข้อความล้วน (`textContent`) เท่านั้น
- เซฟทุก 30 วินาทีเมื่อเปลี่ยน, ตอนออก และเมื่อได้รับ SIGTERM
- ไม่มีการกระทำ 10 นาที ตัดการเชื่อมต่อ
- ช่องแผนที่ 16x16 ขยาย 3 เท่า ข้อความ UI เป็นภาษาไทย ภาพใช้ CC0 เท่านั้น
- `DATABASE_URL` ของเกมจริงอยู่ใน Render เท่านั้น
- ทุก import ภายในเป็น ESM ชื่อแพ็กเกจคือ `@mmo/shared`, `@mmo/server`, `@mmo/client`

## Review Focus

1. เปิดแป้นพิมพ์ภาษาไทยอยู่ แล้วกด WASD: ต้องเดินได้ (Task 8)
2. กดเดินค้างแล้วสลับหน้าต่าง: ต้องหยุด ไม่เดินเองต่อ (Task 8)
3. เปิดสองแท็บบัญชีเดียวกัน: แท็บเก่าหยุดและบอกเหตุผล ไม่แย่งกันต่อใหม่วนไป (Task 7)
4. ฐานข้อมูลหลับหรือตัดการเชื่อมต่อ: เซิร์ฟเวอร์ไม่ล่ม และเซฟซ้ำจนสำเร็จ (Task 2, 4)
5. สมัคร `Nari` ทั้งที่มี `nari` หรือชื่อไทยที่เข้ารหัส Unicode ต่างกัน: ต้องนับว่าซ้ำ (Task 3)

## File Structure

```
package.json, package-lock.json, tsconfig.base.json, vitest.config.ts, .gitignore, .nvmrc
playwright.config.ts, render.yaml, README.md, .github/workflows/ci.yml
shared/src/
  constants.ts      ตัวเลขกลาง
  protocol.ts       รูปแบบข้อความและ close code
  movement.ts       เดินและชนกำแพง
  maps/town.ts      แผนที่เมือง
  index.ts          re-export
server/src/
  main.ts           อ่าน env, เริ่มและปิดเซิร์ฟเวอร์
  config.ts         ตรวจค่า env
  app.ts            ประกอบ Colyseus + Express
  db/{db,migrate,migrations}.ts
  auth/{password,accounts,rateLimit,routes}.ts
  characters/{repo,saver}.ts
  rooms/{schema,TownRoom,inputQueue}.ts
  chat/{chat,adminCommands}.ts
client/
  index.html, vite.config.ts, public/assets/{*.png,CREDITS.md}
  src/main.ts, src/style.css
  src/net/{api,connection}.ts
  src/game/{TownScene,keyboard,prediction,interpolation}.ts
  src/ui/{authScreen,chatBox,hud,settings,overlay}.ts
e2e/smoke.spec.ts
```
เทสต์อยู่ที่ `<workspace>/test/<ชื่อไฟล์>.test.ts`

---

### Task 1: โครงโปรเจกต์และกติกาการเดิน

**Files:** Create ไฟล์ตั้งค่าที่ราก (ยกเว้น Playwright, Render, CI, README), `package.json` + `tsconfig.json` ของแต่ละ workspace, `shared/src/*`; Test: `shared/test/movement.test.ts`

**Interfaces (Produces):**
```ts
// constants.ts
TILE = 16; TICK_RATE = 20; WALK_SPEED = 80 /* px/วินาที = 4 px/tick */; HITBOX = { w: 10, h: 8 }
CHAT_MAX = 200; CHAT_INTERVAL_MS = 1000; SAVE_INTERVAL_MS = 30_000; IDLE_MS = 600_000
RECONNECT_SECONDS = 15; MAX_PLAYERS = 40; SESSION_DAYS = 30
// protocol.ts
type MoveInput = { seq: number; dx: -1|0|1; dy: -1|0|1 }          // client → "move"
type ChatSend = { text: string }                                  // client → "chat"
type ChatEvent = { kind: "player"|"system"; from?: string; text: string } // server → "chat"
CLOSE = { REPLACED: 4100, IDLE: 4101, BANNED: 4102 } as const
// movement.ts  (x,y คือกึ่งกลาง hitbox ที่เท้า หน่วยพิกเซลก่อนขยาย)
interface GameMap { id: string; name: string; width: number; height: number; solid: boolean[]; tiles: string[]; spawn: Vec }
type Vec = { x: number; y: number }
isBlocked(map: GameMap, x: number, y: number): boolean             // นอกแผนที่ = ชน
stepMove(map: GameMap, pos: Vec, dx: number, dy: number): Vec      // หนึ่ง tick
// maps/town.ts
TOWN: GameMap   // id "town", name "เมือง", 40x30 ช่อง สร้างจาก ASCII
```

- [ ] **Step 1:** `git init -b main` แล้วสร้างไฟล์ตั้งค่า `.gitignore` ต้องมี `node_modules`, `dist`, `.data`, `.env*`, `test-results` สคริปต์ราก: `dev` (เปิด server และ client ด้วย `concurrently`), `build`, `start`, `typecheck`, `test`, `e2e` ตั้ง `engines.node` เป็น `22.x` ให้ `tsx` อยู่ใน dependencies ของ server เพราะใช้รันจริง แล้ว `npm install`
- [ ] **Step 2: เขียนเทสต์**
```ts
it("เดินตรง 4 พิกเซลต่อ tick", () => expect(stepMove(OPEN, {x:80,y:80}, 1, 0)).toEqual({x:84,y:80}));
it("เดินเฉียงไม่เร็วกว่าเดินตรง", () => {
  const p = stepMove(OPEN, {x:80,y:80}, 1, 1);
  expect(Math.hypot(p.x-80, p.y-80)).toBeCloseTo(4, 5);
});
it("ชนกำแพงขวาแล้วยังไถลลงได้", () => { /* x คงเดิม, y เพิ่ม */ });
it("ออกนอกแผนที่ไม่ได้", () => expect(isBlocked(OPEN, -1, 80)).toBe(true));
it("จุดเกิดในเมืองไม่ชน และเดินถึงทุกช่องที่เดินได้", () => { /* flood fill จาก TOWN.spawn */ });
```
  `OPEN` คือแผนที่ทดสอบ 20x20 ไม่มีกำแพง เทสต์ชนกำแพงใช้แผนที่ที่มีคอลัมน์ทึบ และยืนยันว่า x ไม่ขยับ y เพิ่มมากกว่า 0
- [ ] **Step 3:** `npx vitest run shared` ต้อง FAIL เพราะยังไม่มี `stepMove`
- [ ] **Step 4:** เขียน `shared/src/*` ปรับความยาวเวกเตอร์เฉียงก่อน แล้วลองขยับแกน x และ y แยกกัน แผนที่เมืองมีรั้วรอบ บ้าน ต้นไม้ น้ำ ลานกลาง และที่ว่างสำหรับร้านค้าและแท่นตื่นพลังในอนาคต
- [ ] **Step 5:** `npx vitest run shared` และ `npm run typecheck` ต้องผ่าน
- [ ] **Step 6:** Commit `feat: project skeleton and shared movement rules`

### Task 2: ฐานข้อมูลและ migration

**Files:** Create `server/src/config.ts`, `server/src/db/*`; Test: `server/test/{config,db}.test.ts`

**Interfaces (Produces):**
```ts
interface Config { port: number; production: boolean; databaseUrl?: string; adminUsername?: string }
loadConfig(env: NodeJS.ProcessEnv): Config         // PORT ค่าเริ่มต้น 2567
interface Queryable { query<T>(sql: string, params?: unknown[]): Promise<T[]> }
interface Db extends Queryable { transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>; close(): Promise<void> }
openDb(config: Config): Promise<Db>                 // production = pg, นอกนั้น PGlite ที่ .data/pglite
openMemoryDb(): Promise<Db>                         // สำหรับเทสต์
migrate(db: Db): Promise<void>
```
Migration 1:
- `accounts(id bigserial pk, username, username_key unique, password_hash, banned bool default false, muted_until timestamptz null, created_at)`
- `sessions(token_hash pk, account_id fk cascade, expires_at)`
- `characters(id bigserial pk, account_id unique fk cascade, zone text default 'town', x real, y real, updated_at)`

ตาราง `items` และคอลัมน์เลเวล/ทอง จะเพิ่มด้วย migration ในช่วงที่ใช้จริง

- [ ] **Step 1: เขียนเทสต์**
  - `production` ไม่มี `DATABASE_URL` → `loadConfig` throw
  - ไม่ใช่ `production` แต่มี `DATABASE_URL` → throw ข้อความบอกว่าห้ามใช้ฐานข้อมูลจริงในเครื่อง
  - `migrate` รันสองครั้งแล้วข้อมูลเดิมอยู่ครบ
  - transaction ที่ throw กลางทางไม่เหลือข้อมูล
- [ ] **Step 2:** `npx vitest run server` ต้อง FAIL
- [ ] **Step 3:** เขียนโค้ด migration เก็บเป็น array ของ `{ id, sql }` บันทึกใน `schema_migrations` แต่ละรายการรันใน transaction และใช้ `pg_advisory_xact_lock` ฝั่ง pg; Pool ตั้ง `max: 5`, `idleTimeoutMillis: 10_000`, `connectionTimeoutMillis: 10_000` และต้องมี `pool.on("error")` ที่ log เฉพาะข้อความ (Review Focus 4)
- [ ] **Step 4:** เพิ่มเทสต์ที่ export ฟังก์ชัน `createPool(url)` แล้ว `pool.emit("error", new Error("x"))` ต้องไม่ throw จากนั้นรันให้ผ่านทั้งหมด
- [ ] **Step 5:** Commit `feat: database access and migrations`

### Task 3: บัญชีและ HTTP API

**Files:** Create `server/src/auth/*`, `server/src/app.ts` (เฉพาะส่วน Express); Test: `server/test/{accounts,authRoutes}.test.ts`

**Interfaces:**
- Consumes: `Db`, `openMemoryDb`, `migrate`, `TOWN`, `SESSION_DAYS`
- Produces:
```ts
type SessionUser = { accountId: string; username: string; isAdmin: boolean; mutedUntil: Date | null }
class Accounts {
  constructor(db: Db, adminUsername?: string)
  register(username: string, password: string): Promise<{ token: string; user: SessionUser }>
  login(username: string, password: string): Promise<{ token: string; user: SessionUser }>
  bySession(token: string | undefined): Promise<SessionUser | null>   // หมดอายุหรือโดนแบน = null
  logout(token: string): Promise<void>
  changePassword(accountId: string, current: string, next: string, keepToken: string): Promise<void>
  resetPassword(username: string): Promise<{ accountId: string; password: string }>
  setBanned(username: string, banned: boolean): Promise<{ accountId: string }>
  setMuted(username: string, until: Date | null): Promise<{ accountId: string }>
}
class AuthError extends Error { code: "invalid_input"|"name_taken"|"bad_credentials"|"banned"|"not_found" }
usernameKey(name: string): string                 // trim → NFC → toLowerCase
readSessionCookie(cookieHeader: string | null | undefined): string | undefined   // cookie ชื่อ "sid"
class RateLimiter { constructor(max: number, windowMs: number); hit(key: string): boolean } // false = เกิน
configureExpress(app: express.Application, deps: { db: Db; accounts: Accounts; production: boolean }): void
```

| Route | สำเร็จ | ผิดพลาด |
|---|---|---|
| `POST /api/register` | 201 `{username,isAdmin}` | 400, 409, 429 |
| `POST /api/login` | 200 `{username,isAdmin}` | 401, 403 (แบน), 429 |
| `POST /api/logout` | 204 | |
| `GET /api/me` | 200 | 401 |
| `POST /api/password` `{current,next}` | 204 | 400, 401, 429 |
| `GET /healthz` | 200 `{ok:true}` ไม่แตะฐานข้อมูล | |

ข้อผิดพลาดตอบ `{ error: string }` เป็นภาษาไทย Cookie: `HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000` และ `Secure` เมื่อ production ตั้ง `trust proxy` เป็น 1 เมื่อ production และจำกัด JSON body 10 KB

- [ ] **Step 1: เขียนเทสต์ `accounts`**
  - ชื่อ 2 ตัว, 17 ตัว, มีช่องว่างหรือ `<` → `invalid_input`; `นักรบ99` ผ่าน
  - รหัสผ่าน 7 ตัว → `invalid_input`
  - มี `nari` แล้วสมัคร `NARI` → `name_taken`; ชื่อไทยที่มีสระอำแบบ `ํ`+`า` กับ `ำ` นับว่าซ้ำ (Review Focus 5)
  - สมัครแล้วมี character หนึ่งแถวที่ `TOWN.spawn`
  - `password_hash` และ `token_hash` ในฐานข้อมูลไม่มีค่าดิบ
  - ชื่อที่ไม่มีอยู่กับรหัสผิดให้ error `bad_credentials` เหมือนกัน
  - เซสชันหมดอายุหรือบัญชีโดนแบน → `bySession` คืน null
  - เปลี่ยนรหัสผ่านแล้วเซสชันอื่นใช้ไม่ได้ แต่เซสชันปัจจุบันยังใช้ได้
  - `resetPassword` ทำให้เซสชันเดิมทั้งหมดใช้ไม่ได้ และรหัสที่คืนมาล็อกอินได้
- [ ] **Step 2: เขียนเทสต์ `authRoutes`** ยิง HTTP จริงบนพอร์ตสุ่ม: สมัคร → `me` → ออกจากระบบ → `me` ได้ 401; cookie มี `HttpOnly` และ `SameSite=Lax`; ล็อกอินผิดครั้งที่ 21 ใน 15 นาทีได้ 429
- [ ] **Step 3:** รันให้ FAIL แล้วเขียนโค้ด
  - `usernameKey` แทน `ํ`+`า` (U+0E4D U+0E32) ด้วย `ำ` (U+0E33) หลัง NFC เพราะ NFC ไม่รวมให้ ชื่อที่เก็บแสดงใช้การแทนแบบเดียวกัน
  - ตรวจรูปแบบชื่อด้วย `/^[\p{Script=Thai}A-Za-z0-9]{3,16}$/u`
  - `crypto.scrypt` แบบ async, salt 16 ไบต์, เก็บเป็น `scrypt$N$r$p$salt$hash`, เทียบด้วย `timingSafeEqual`; ชื่อที่ไม่มีอยู่ต้องคำนวณแฮชหลอกเพื่อให้ใช้เวลาใกล้กัน
  - โทเคน 32 ไบต์ base64url เก็บ SHA-256
  - ซ้ำพร้อมกันให้จับ unique violation (`23505`) เป็น `name_taken`
  - จำกัดต่อ IP: สมัคร 5 ครั้ง/ชั่วโมง, ล็อกอินที่ผิดและเปลี่ยนรหัส 20 ครั้ง/15 นาที `RateLimiter` ต้องล้าง key ที่หมดเวลา
- [ ] **Step 4:** `npx vitest run server` ต้องผ่าน
- [ ] **Step 5:** Commit `feat: accounts, sessions and auth API`

### Task 4: ระบบเซฟตัวละคร

**Files:** Create `server/src/characters/{repo,saver}.ts`; Test: `server/test/saver.test.ts`

**Interfaces (Produces):**
```ts
type CharacterData = { accountId: string; zone: string; x: number; y: number }
interface CharacterRepo { load(accountId: string): Promise<CharacterData>; save(c: CharacterData): Promise<void> }
class PgCharacterRepo implements CharacterRepo { constructor(db: Db) }
class CharacterSaver {
  constructor(repo: CharacterRepo)
  load(accountId: string): Promise<CharacterData>  // ถ้ามีข้อมูลค้างเซฟในหน่วยความจำ ใช้ตัวนั้น
  update(c: CharacterData): void                   // คัดลอกค่าและทำเครื่องหมายว่าต้องเซฟ
  flush(accountId: string): Promise<boolean>       // false = ล้มเหลว ข้อมูลยังค้างไว้
  flushAll(): Promise<boolean>
  start(): void; stop(): void                      // flushAll ทุก SAVE_INTERVAL_MS
}
```

- [ ] **Step 1: เขียนเทสต์** ใช้ repo ปลอม
  - ไม่มีการเปลี่ยนแปลง → `flushAll` ไม่เรียก `save`
  - `save` ล้มเหลวครั้งแรก → คืน false, `load` ยังได้ค่าล่าสุด, `flushAll` ครั้งถัดไปสำเร็จ (Review Focus 4)
  - `update` ระหว่างที่ `save` ยังไม่เสร็จ → ค่าใหม่ไม่หาย และถูกเซฟหลังค่าเก่าเสมอ
  - `PgCharacterRepo` เซฟแล้วโหลดได้ `x,y` เดิม
- [ ] **Step 2:** รันให้ FAIL แล้วเขียนโค้ด เก็บเลขรุ่นต่อบัญชี ล้างเครื่องหมายเฉพาะเมื่อรุ่นที่เซฟตรงกับรุ่นล่าสุด และต่อคิวการเซฟของบัญชีเดียวกัน
- [ ] **Step 3:** รันให้ผ่าน แล้ว commit `feat: character saving with retry`

### Task 5: ห้องเมืองแบบเรียลไทม์

**Files:** Create `server/src/rooms/*`, `server/src/main.ts`; Modify `server/src/app.ts`; Test: `server/test/{inputQueue,townRoom}.test.ts`

**Interfaces:**
- Consumes: `Accounts.bySession`, `readSessionCookie`, `CharacterSaver`, `stepMove`, `TOWN`, `MoveInput`, `CLOSE`
- Produces:
```ts
const Player = schema({ name: t.string(), x: t.number(), y: t.number(), facing: t.string() /* up|down|left|right */,
  lastSeq: t.number(), online: t.boolean() }, "Player")
const TownState = schema({ players: t.map(Player) }, "TownState")   // key = sessionId
class InputQueue { push(i: MoveInput): void; take(): MoveInput[] }  // เรียก take หนึ่งครั้งต่อ tick
type Services = { db: Db; accounts: Accounts; saver: CharacterSaver; config: Config }
createGameServer(services: Services): Server                        // app.ts
startTown(): Promise<void>                                          // เรียกหลัง listen
// TownRoom
kickAccount(accountId: string, closeCode: number): void
```

กติกา:
- **ห้องเดียวเสมอ:** `matchMaker.controller.exposedMethods = ["join", "reconnect"]`, `startTown` สร้างห้อง `town` ด้วย `autoDispose = false` และไคลเอนต์ใช้ `sdk.join("town")`
- **ตรวจตัวตน:** `static onAuth(token, options, context)` อ่าน `context.headers.get("cookie")` แล้วเรียก `bySession` ปฏิเสธเมื่อไม่มีเซสชัน หรือมีผู้เล่น 40 คนแล้ว (บัญชีที่อยู่ในห้องอยู่แล้วเข้าแทนได้)
- **ล็อกอินซ้อน:** `onJoin` เรียก `kickAccount(id, CLOSE.REPLACED)` ก่อนโหลดตำแหน่ง ต้องครอบคลุมตัวที่กำลังรอ reconnect ด้วย
- **หลุด:** `onDrop` ตั้ง `online=false` แล้ว `allowReconnection(client, 15)`; ออกจริงให้ลบผู้เล่นและ `flush`
- **คิวคำสั่ง:** โควตาเติม 1 ต่อ tick สะสมได้ 5, คิวยาวสุด 10, ทิ้ง `seq` ที่ไม่มากกว่าเดิม
- **ข้อความผิด:** ตรวจด้วย zod แล้วทิ้งเงียบๆ ข้อความชนิดอื่นรับด้วย `onMessage("*")` แล้วทิ้ง และ `maxMessagesPerSecond = 60`
- **ปิดเครื่อง:** callback `server.onBeforeShutdown` เรียก `flushAll` ก่อนห้องถูกปิด และปิดฐานข้อมูลใน `onShutdown`

- [ ] **Step 1: เขียนเทสต์ `inputQueue`**: ส่ง 100 คำสั่งใน 1 tick แล้วเรียก `take` 20 ครั้ง ได้รวมไม่เกิน 10; ส่งทีละ 1 ต่อ tick ได้ครบ; `seq` ซ้ำหรือย้อนถูกทิ้ง
- [ ] **Step 2: เขียนเทสต์ `townRoom`** ด้วย `@colyseus/testing` และ `ColyseusSDK` ที่ส่ง header cookie
  - ไม่มี cookie เข้าห้องไม่ได้
  - ผู้เล่นสองคนเห็นกันใน `state.players`
  - ส่ง `move` 5 ครั้งไปขวา ตำแหน่งเพิ่ม 20 และ `lastSeq` เป็น 5
  - ส่ง `{seq:1,dx:999,dy:0}` หรือ `{x:0,y:0}` ตำแหน่งไม่เปลี่ยนและไม่หลุด
  - เดิน ออก แล้วเข้าใหม่ อยู่ที่ตำแหน่งเดิม
  - บัญชีเดียวกันเข้าครั้งที่สอง ตัวแรกได้ close code 4100 และเหลือผู้เล่น 1 ตัว
  - เรียก `create("town")` จากไคลเอนต์ถูกปฏิเสธ
  - ไม่มีการกระทำเกิน `IDLE_MS` ได้ close code 4101 (ตั้งเวลาล่าสุดย้อนหลังในเทสต์)
  - `gracefullyShutdown(false)` แล้วตำแหน่งล่าสุดอยู่ในฐานข้อมูล
- [ ] **Step 3:** รันให้ FAIL แล้วเขียนโค้ด ใช้ `setFixedTimestep(fn, 20)` และ `patchRate = 50`
- [ ] **Step 4:** `main.ts` เรียงลำดับ: `loadConfig` → `openDb` → `migrate` → `listen` → `startTown` → `saver.start()` โดย `/healthz` ตอบ 503 จนกว่า `startTown` เสร็จ
- [ ] **Step 5:** รันเทสต์ให้ผ่าน แล้วเปิด `npm run dev -w @mmo/server` และ `curl localhost:2567/healthz` ต้องได้ `{"ok":true}`
- [ ] **Step 6:** Commit `feat: realtime town room`

### Task 6: แชตและคำสั่งผู้ดูแล

**Files:** Create `server/src/chat/*`; Modify `server/src/rooms/TownRoom.ts`; Test: `server/test/{chat,adminCommands}.test.ts`

**Interfaces (Produces):**
```ts
cleanChat(raw: unknown): string | null       // trim, ลบอักขระควบคุม, ว่างหรือเกิน 200 = null
parseCommand(text: string): { name: string; args: string[] } | null    // ขึ้นต้นด้วย "/"
runAdminCommand(cmd, ctx: { accounts: Accounts; actor: SessionUser;
  kick(accountId: string, code: number): void; setMuted(accountId: string, until: Date | null): void }): Promise<string>
```

| คำสั่ง | ผล |
|---|---|
| `/mute ชื่อ [นาที]` | ห้ามแชต ค่าเริ่มต้น 60 นาที มีผลทันที |
| `/unmute ชื่อ` | ยกเลิก (เพิ่มจาก spec เพราะไม่มีแล้วแก้การ mute ผิดคนไม่ได้) |
| `/ban ชื่อ` / `/unban ชื่อ` | แบน ลบเซสชัน และเตะด้วยรหัส 4102 / ยกเลิก |
| `/resetpw ชื่อ` | ตอบรหัสชั่วคราวเฉพาะผู้ดูแล และเตะบัญชีนั้นด้วยรหัส 4100 |

- [ ] **Step 1: เขียนเทสต์**
  - 200 ตัวอักษรผ่าน 201 ไม่ผ่าน; สองข้อความใน 1 วินาที คนอื่นได้รับข้อความเดียวและผู้ส่งได้ข้อความระบบ
  - ผู้เล่นโดน mute ส่งแล้วคนอื่นไม่เห็น และผู้ส่งเห็นเวลาที่เหลือ
  - ผู้เล่นทั่วไปพิมพ์ `/ban x` ได้ "ไม่มีสิทธิ์" และไม่มีผล; ข้อความ `/` ทุกแบบไม่ถูกกระจาย
  - ผู้ดูแล `/ban x` แล้ว x หลุดด้วยรหัส 4102 และล็อกอินใหม่ได้ 403
  - ผู้ดูแล `/resetpw x` แล้วรหัสปรากฏเฉพาะที่ผู้ดูแล ไม่ปรากฏใน `console`
  - ใช้คำสั่งกับตัวเองถูกปฏิเสธ; ชื่อที่ไม่มีได้ "ไม่พบผู้เล่นนี้"
- [ ] **Step 2:** รันให้ FAIL → เขียนโค้ด → รันให้ผ่าน
- [ ] **Step 3:** Commit `feat: chat and admin commands`

### Task 7: หน้าเข้าเกมและการเชื่อมต่อ

**Files:** Create `client/index.html`, `client/vite.config.ts`, `client/src/{main.ts,style.css}`, `client/src/net/*`, `client/src/ui/{authScreen,overlay}.ts`; Test: `client/test/connection.test.ts`

**Interfaces (Produces):**
```ts
// api.ts
api.me(): Promise<Me|null>; api.login(u,p): Promise<Me>; api.register(u,p): Promise<Me>
api.logout(): Promise<void>; api.changePassword(current,next): Promise<void>   // Me = {username,isAdmin}
waitForServer(onWaiting: () => void): Promise<void>    // ลอง /healthz ทุก 3 วินาที เรียก onWaiting เมื่อรอเกิน 2 วินาที
// connection.ts
type CloseAction = "rejoin" | "replaced" | "idle" | "banned"
closeAction(code: number): CloseAction
class Connection { constructor(join: () => Promise<Room>, wait: () => Promise<void>)
  start(): Promise<void>; onRoom(cb: (room: Room) => void): void; onStatus(cb: (s: Status) => void): void }
type Status = "connecting" | "online" | "reconnecting" | "replaced" | "idle" | "banned"
```

ข้อความหน้าจอ:
- รอปลุก: `กำลังปลุกโลก... อาจใช้เวลาราว 1 นาที`
- 4100: `บัญชีนี้ถูกเปิดจากที่อื่น หรือรหัสผ่านถูกรีเซ็ต` พร้อมปุ่ม `เล่นที่นี่`
- 4101: `คุณพักไปนาน โลกเลยพักด้วย` พร้อมปุ่ม `กลับเข้าเกม`
- 4102: `บัญชีนี้ถูกระงับ`
- อื่นๆ: `การเชื่อมต่อหลุด กำลังต่อใหม่...`
- หน้าสมัคร: `รุ่นนี้กู้รหัสผ่านเองไม่ได้ ถ้าลืมต้องให้ผู้ดูแลรีเซ็ต`

- [ ] **Step 1: เขียนเทสต์** ใช้ `join` ปลอมและ fake timers
  - `closeAction(4100|4101|4102)` ได้ `replaced|idle|banned` รหัสอื่นได้ `rejoin`
  - ปิดด้วย 4100 แล้ว `join` ไม่ถูกเรียกซ้ำ จนกว่าผู้ใช้กดปุ่ม (Review Focus 3)
  - ปิดเพราะเซิร์ฟเวอร์รีสตาร์ต → รอ `/healthz` แล้ว join ใหม่; ล้มเหลวให้เว้น 1, 2, 4 วินาที สูงสุด 10
- [ ] **Step 2:** รันให้ FAIL แล้วเขียนโค้ด ตอน dev ให้ Vite proxy `/api` และ `/healthz` ไปพอร์ต 2567 ส่วน SDK ต่อ `http://${location.hostname}:2567`; ตอน production ใช้ `location.origin`
- [ ] **Step 3:** ให้ `configureExpress` เสิร์ฟ `client/dist` เมื่อ production โดย `index.html` เป็น `no-cache` และไฟล์ที่มี hash แคช 1 ปี
- [ ] **Step 4:** รันเทสต์ให้ผ่าน เปิด `npm run dev` แล้วสมัครและเห็นสถานะ online
- [ ] **Step 5:** Commit `feat: login screen and connection handling`

### Task 8: โลกในเบราว์เซอร์

**Files:** Create `client/src/game/*`, `client/public/assets/*`; Modify `client/src/main.ts`; Test: `client/test/{keyboard,prediction,interpolation}.test.ts`

**Interfaces (Produces):**
```ts
class Keyboard { constructor(target: Window); enabled: boolean; direction(): { dx: -1|0|1; dy: -1|0|1 } }
class Predictor { constructor(map: GameMap, start: Vec); tick(dx, dy): MoveInput | null   // ยืนนิ่ง = null
  reconcile(server: Vec, lastSeq: number): void; renderPosition(alpha: number): Vec }
class Interpolator { push(pos: Vec, now: number): void; at(now: number): Vec }  // หน่วง 100 ms
```

- [ ] **Step 1: เขียนเทสต์**
  - event ที่ `code: "KeyW"` แต่ `key: "ไ"` ทำให้เดินขึ้น (Review Focus 1)
  - กด `KeyD` ค้างแล้ว `blur` → ทิศเป็น 0,0 (Review Focus 2); `enabled=false` ก็เป็น 0,0
  - กด A และ D พร้อมกันได้ `dx: 0`
  - เดินล่วงหน้า 5 ก้าว เซิร์ฟเวอร์ยืนยันก้าวที่ 3 ที่ตำแหน่งตรงกัน → ตำแหน่งสุดท้ายไม่ขยับ
  - เซิร์ฟเวอร์ตอบตำแหน่งต่าง → ผลเท่ากับตำแหน่งเซิร์ฟเวอร์บวกก้าวที่ยังไม่ยืนยัน
  - `Interpolator` ระหว่างสองจุดได้ค่ากลาง และไม่เลยจุดล่าสุด
- [ ] **Step 2:** รันให้ FAIL แล้วเขียนทั้งสามคลาสให้ผ่าน เปลี่ยนห้องหลังต่อใหม่ต้องเริ่ม `seq` และ `Predictor` ใหม่
- [ ] **Step 3:** ดาวน์โหลด Kenney Tiny Town (`https://kenney.nl/assets/tiny-town`) และ Tiny Dungeon ลงโฟลเดอร์ชั่วคราว ตรวจไฟล์ license ว่าเป็น CC0 แล้วคัดลอกเฉพาะ tilemap ที่ใช้ บันทึกชื่อ ผู้สร้าง ลิงก์ และสัญญาใน `CREDITS.md`
- [ ] **Step 4:** เขียน `TownScene`: วาดแผนที่จาก `TOWN.tiles`, กล้องตามผู้เล่นและไม่ออกนอกแผนที่, zoom 3, `pixelArt: true`, เรียงลำดับวาดตาม y, ชื่อเหนือหัว, ตัวเด้งเบาๆ ขณะเดิน, ผู้เล่นที่ `online=false` โปร่งใส 50%
- [ ] **Step 5:** เปิดสองหน้าต่างด้วยคนละบัญชี (หน้าต่างหนึ่งแบบไม่ระบุตัวตน) ตรวจว่าเห็นกัน เดินลื่น ชนกำแพงไม่กระตุก และ console ไม่มี error
- [ ] **Step 6:** Commit `feat: playable town in the browser`

### Task 9: แชต HUD และตั้งค่า พร้อมเทสต์ในเบราว์เซอร์

**Files:** Create `client/src/ui/{chatBox,hud,settings}.ts`, `playwright.config.ts`, `e2e/smoke.spec.ts`; Modify `client/src/main.ts`

- [ ] **Step 1: เขียน `e2e/smoke.spec.ts`** รันกับ build จริงและ PGlite ในโฟลเดอร์ชั่วคราว
  - สองบริบทเบราว์เซอร์สมัครคนละบัญชี A ส่ง `สวัสดี` แล้ว B เห็น
  - A ส่ง `<img src=x onerror=alert(1)>` แล้ว B เห็นเป็นข้อความ และไม่มี element `img` ในแชต
  - ขณะพิมพ์ `wasd` ในแชต ตำแหน่งไม่เปลี่ยน
  - A เดิน รีเฟรช แล้วตำแหน่งต่างจากเดิมไม่เกิน 4 พิกเซล (อ่านจาก `window.__game` ที่เปิดเฉพาะเมื่อ build ด้วย `VITE_E2E=1`)
- [ ] **Step 2:** `npm run e2e` ต้อง FAIL ที่แชต
- [ ] **Step 3:** เขียน UI
  - แชต: Enter เปิดและส่ง, Esc ปิด, ไม่ส่งระหว่าง `isComposing`, เก็บ 100 ข้อความล่าสุด, ปิด `Keyboard` ขณะพิมพ์
  - HUD: ชื่อพื้นที่ จำนวนคนออนไลน์ และคำแนะนำปุ่ม WASD/Enter
  - ตั้งค่า: เปลี่ยนรหัสผ่าน และออกจากระบบ
- [ ] **Step 4:** `npm run e2e`, `npm test`, `npm run typecheck` ต้องผ่าน
- [ ] **Step 5:** Commit `feat: chat, HUD and settings`

### Task 10: ขึ้นออนไลน์

**Files:** Create `.github/workflows/ci.yml`, `render.yaml`, `README.md`

- [ ] **Step 1:** CI ทุก push และ PR บน Node 22 แยกสอง job ที่รันพร้อมกัน: `check` (`npm ci`, typecheck, test, build) และ `e2e` (ติดตั้งเฉพาะ chromium)
- [ ] **Step 2:** `render.yaml`: web service, `runtime: node`, `plan: free`, `region: singapore`, `branch: main`, `autoDeployTrigger: checksPass`, `healthCheckPath: /healthz`, build `npm ci --include=dev && npm run build`, start `npm start`, env `NODE_ENV=production` และ `DATABASE_URL`, `ADMIN_USERNAME` แบบ `sync: false` ตรวจกับ `https://render.com/schema/render.yaml.json`
- [ ] **Step 3:** จำลองเกมจริงในเครื่อง: รันเซิร์ฟเวอร์แบบ production กับ PostgreSQL ชั่วคราว (Docker) เปิดเว็บ เดิน ส่ง SIGTERM แล้วเปิดใหม่ ตำแหน่งต้องอยู่เดิม ทำใน container Linux เพราะ Windows ส่ง SIGTERM แบบเดียวกันไม่ได้
- [ ] **Step 4:** `README.md` ภาษาไทย: วิธีรันในเครื่อง, วิธีอัปเดตเกมจริง, คำสั่งผู้ดูแล, วิธีย้อนเวอร์ชันใน Render
- [ ] **Step 5:** Commit `chore: CI and Render deployment`
- [ ] **Step 6 (เจ้าของโปรเจกต์ทำ โดยมีคนพาทำ):**
  1. สร้าง repo ส่วนตัวบน GitHub แล้วอนุมัติให้ push
  2. สร้างโปรเจกต์ Neon ภูมิภาค Singapore ตรวจว่าแพ็กเกจฟรีเลือกได้ (ภูมิภาคเปลี่ยนทีหลังไม่ได้) แล้วคัดลอก connection string แบบ direct
  3. สร้าง Blueprint ใน Render จาก repo และวาง `DATABASE_URL` ใน Render เท่านั้น ไม่ส่งในแชต
  4. สมัครบัญชีตัวเองในเกม **ก่อน** แล้วค่อยตั้ง `ADMIN_USERNAME` เป็นชื่อนั้น เพื่อกันคนอื่นสมัครชื่อผู้ดูแลตัดหน้า
- [ ] **Step 7: ตรวจบนเกมจริง:** สมัคร เดิน แชตจากสองอุปกรณ์, `/mute` ใช้ได้, push การแก้เล็กๆ แล้วเกมอัปเดตเองและผู้เล่นต่อกลับที่ตำแหน่งเดิม, ปล่อยให้หลับเกิน 15 นาทีแล้วเปิดใหม่เห็นข้อความปลุกโลก

---

## เกณฑ์จบช่วงที่ 1

- เทสต์ทั้งหมด typecheck และ e2e ผ่านใน CI
- Task 10 Step 7 ผ่านครบบนลิงก์จริง
- ทดสอบโหลด 20 คนอยู่ในช่วงที่ 5 ตาม spec
