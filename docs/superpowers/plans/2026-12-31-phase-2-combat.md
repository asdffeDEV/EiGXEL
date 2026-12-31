# ช่วงที่ 2 ต่อสู้ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ออกจากเมืองไปทุ่ง สู้สไลม์ หมาป่า และก็อบลินด้วยนักดาบ เก็บเลเวล 1-10 ตายแล้วกลับเมือง โดยเลเวลไม่หายแม้เกมอัปเดต

**Architecture:** เมืองและทุ่งเป็น Colyseus room คนละห้องที่ใช้คลาสเดียวกัน (`ZoneRoom`) ต่างกันที่ข้อมูลพื้นที่ใน `shared/` สูตรต่อสู้เป็นฟังก์ชันล้วนใน `shared/` ส่วน `server/` เป็นผู้ตัดสินดาเมจ คูลดาวน์ และ EXP ไคลเอนต์ส่งแค่ทิศเล็งและปุ่ม แล้วเล่นท่าของตัวเองล่วงหน้า การเซฟใช้เลขสิทธิ์ (save token) กันเซิร์ฟเวอร์เก่าเขียนทับ

**Tech Stack:** ของเดิมทั้งหมด ไม่เพิ่ม dependency

**Spec:** `docs/superpowers/specs/2026-12-30-web-mmorpg-design.md` (หัวข้อค่าพลัง ความก้าวหน้า ตาย เซฟ) และ `docs/superpowers/specs/2026-12-31-dark-fantasy-art-design.md`

## ให้เจ้าของดูก่อนอนุมัติ

![ท่าฟันของอัศวินและมอนสเตอร์ จากไฟล์จริงที่จะใช้](images/phase-2-art-check.png)

ภาพ: ก็อบลินและหมาป่าโดย Stephen "Redshrike" Challener กับ William.Thompsonj (OGA-BY 3.0), สไลม์โดย Charles Sanchez กับ bluecarrot16 (CC-BY-SA 3.0), ดาบโดย Johannes Sjölund กับ bluecarrot16 (OGA-BY 3.0), อัศวินตามรายชื่อใน `client/public/art/credits.json` ภาพรวมนี้ใช้สัญญา CC-BY-SA 3.0

**เล่นแล้วจะเจออะไร:** เดินไปประตูเมืองแล้วกด E → ออกมาหน้ากำแพงเมืองฝั่งทุ่ง สไลม์อยู่ใกล้เมือง หมาป่าอยู่กลางทุ่ง ค่ายก็อบลินอยู่ไกลสุด คลิกซ้ายค้างเพื่อฟันไปทางเมาส์ ตัวเลขดาเมจลอยขึ้น อัปเลเวลแล้วได้สกิลที่เลเวล 1, 3, 6 ตายแล้ว 3 วินาทีต่อมาฟื้นในเมือง

**สิ่งที่ผมเลือกให้ (แก้ได้):**
1. **คลิกค้างเพื่อฟันต่อเนื่อง** ไม่ต้องคลิกรัว และเดินไปฟันไปได้
2. **ผ่านประตูด้วยปุ่ม E** ไม่ใช่เดินชน กันออกจากเมืองโดยไม่ตั้งใจ
3. **ฟื้น HP เอง** 4% ต่อวินาที หลังไม่ได้ตีหรือโดนตี 5 วินาที เพราะยายังไม่มีจนช่วงที่ 3
4. **มอนสเตอร์มีจังหวะง้างก่อนตี** เดินหลบได้ทุกตัว และหมาป่าวิ่งช้ากว่าเราเล็กน้อยจึงหนีได้
5. **ตายไม่เสียอะไร** นอกจากต้องเดินกลับ เพราะทองเริ่มมีในช่วงที่ 3
6. **เน็ตหลุดกลางทุ่ง** มอนสเตอร์เลิกสนใจและตีไม่เข้าระหว่างรอต่อกลับ 15 วินาที

**ยังไม่อยู่ในช่วงนี้:** ของ ทอง ร้าน ยา (Q) อาชีพอื่น และหน้าต่างค่าพลัง (C) อยู่ช่วงที่ 3 เพราะก่อนมีของ ทุกคนค่าพลังเท่ากันตามเลเวล

## Global Constraints

- `TILE = 16`, `TICK_RATE = 20`, `WALK_SPEED = 80` และ `stepMove` ไม่เปลี่ยน
- `GAME_VERSION = 3` ห้องเมืองยังชื่อ `town` และตรวจเวอร์ชันก่อนตรวจพื้นที่ แท็บเก่าจึงโหลดหน้าใหม่เองได้
- เพิ่มเฉพาะ migration `id: 2` ต่อท้าย ห้ามแก้ `id: 1` ทุกคอลัมน์ใหม่ต้องมีค่าเริ่มต้นหรือเป็น null ได้ เพื่อให้โค้ดเก่ายังทำงานหลัง Rollback
- เซิร์ฟเวอร์ตัดสินดาเมจ คูลดาวน์ มานา EXP และการเปลี่ยนพื้นที่ทั้งหมด ข้อความผิดรูปแบบถูกทิ้ง
- ห้าม log โทเคน รหัสผ่าน หรือ error ของ Colyseus ทั้งก้อน
- สูตรที่สุ่มรับ `random: () => number` เป็นพารามิเตอร์ เพื่อกำหนดผลในเทสต์ได้
- ภาพ: เกณฑ์สัญญาเดิม ภาพ CC-BY-SA อยู่โฟลเดอร์ `*-sa/` เพิ่มเครดิตพร้อมกันเสมอ ภาพทั้งเกมรวมไม่เกิน 3 MB
- ข้อความที่ผู้เล่นเห็นเป็นไทย ความต่างสีอย่างน้อย 4.5:1
- ทำใน branch `phase-2-combat` ห้าม push ขึ้น `main` จนกว่าเจ้าของอนุมัติ

## Review Focus

1. อัปเดตเกมขณะมีคนเล่น เซิร์ฟเวอร์เก่าเซฟช้ากว่าเซิร์ฟเวอร์ใหม่: เลเวลต้องไม่ย้อน (Task 1)
2. รีเฟรชหรือเน็ตหลุดระหว่างข้ามประตู: เข้าเกมได้ มีตัวเดียว และไม่ค้างหน้า "กำลังเดินทาง" (Task 3)
3. พุ่งชนใส่กำแพง น้ำ หรือขอบแผนที่: ไม่ทะลุและไม่ติดในกำแพง (Task 5)
4. ฟันค้างอยู่แล้วเปิดแชต เปิดตั้งค่า หรือสลับหน้าต่าง: หยุดฟันทันที (Task 6)
5. สองคนฆ่าตัวเดียวกันพร้อมกัน หรือตายพร้อมกับที่ฆ่าได้: EXP ได้คนละครั้งเดียว HP ไม่ติดลบ (Task 4)

## ผลตรวจก่อนเขียนแผน (2026-12-31)

| ใช้ทำ | แหล่ง | ท่าที่มี | สัญญาที่เลือก |
|---|---|---|---|
| ท่าฟันและล้มของอัศวิน (ทุกชั้นที่ใช้อยู่) | ULPC Generator รุ่นที่ `build.py` ตรึงไว้: `*/slash.png`, `*/hurt.png` | ฟัน 6 ภาพ 4 ทิศ, ล้ม 6 ภาพ | OGA-BY 3.0 |
| ดาบ | ULPC `weapon/sword/longsword` (`attack_slash`, `walk`, `universal_behind/walk`, `hurt`) ช่อง 192 พิกเซล วางกึ่งกลางช่องตัว 64 พิกเซล | ฟัน เดิน ล้ม | OGA-BY 3.0 |
| หมาป่า | opengameart.org/content/lpc-wolf-animation | เดิน วิ่ง กัด หอน ตาย 4 ทิศ | OGA-BY 3.0 |
| ก็อบลิน | opengameart.org/content/lpc-goblin (`goblinsword_0.png`) | เดิน ฟัน 4 ทิศ ตาย | OGA-BY 3.0 |
| สไลม์ | opengameart.org/content/lpc-monsters (`slime.png`) | เดิน โจมตี 4 ทิศ | CC-BY-SA 3.0 |

ประกอบท่าฟันทดลองครบทุกชั้นแล้ว ตำแหน่งตรงกันทั้ง 4 ทิศ ชื่อผู้สร้างให้อ่านจาก `CREDITS.csv` และหน้าแหล่งตอนทำ Task 6 ห้ามเดา

## ตัวเลขสมดุล (อยู่ที่เดียวใน `shared/src/combat/`)

**นักดาบ** (L = เลเวล): HP `100 + 20L`, มานา `45 + 5L`, ATK `10 + 2L`, DEF `6 + 2L`, คริติคอล 5%/150%, หลบหลีก 3% มานาฟื้น 4 ต่อวินาที ฟันธรรมดาทุก 500 ms มุม 120° ระยะ 26

| สกิล | ปลด | ผล | มานา | คูลดาวน์ |
|---|---|---|---|---|
| 1 ฟันกว้าง | 1 | มุม 220° ระยะ 36 ดาเมจ x1.6 | 10 | 4 วินาที |
| 2 พุ่งชน | 3 | พุ่ง 64 หน่วยใน 4 tick โดนตัวละครั้ง x1.2 | 15 | 7 วินาที |
| 3 ตั้งรับ | 6 | ลดดาเมจที่ได้รับ 50% นาน 4 วินาที | 20 | 12 วินาที |

| มอนสเตอร์ | เลเวล | HP | ATK | DEF | หลบ | เร็ว | เห็นเราในระยะ | ง้าง / พัก (ms) |
|---|---|---|---|---|---|---|---|---|
| สไลม์ | 1-3 | 24+10L | 4+1.5L | 0 | 0 | 35 | สู้เมื่อโดนตี | 500 / 1500 |
| หมาป่า | 3-6 | 30+12L | 5+2L | 2 | 15% | 70 | 80 | 400 / 1200 |
| ก็อบลิน | 6-8 | 45+14L | 6+2.4L | 10 | 3% | 60 | 90 | 450 / 1300 |

- EXP ต่อตัว `6 + 4L` EXP ที่ต้องใช้จากเลเวล 1 ถึง 9: `[60, 350, 800, 1400, 2200, 3100, 4200, 5500, 6500]` ถ้าฆ่าได้ 5 ตัวต่อนาทีจะถึงเลเวล 10 ในราว 2.5 ชั่วโมง ค่า 5 ตัวต่อนาทีเป็นการประมาณ ให้ปรับหลังเจ้าของเล่นจริง
- มอนสเตอร์เกิดใหม่ 10 วินาที ไล่ได้ไกลสุด 200 หน่วยจากจุดเกิด แล้วเดินกลับ ฟื้นเต็ม และตีไม่เข้าระหว่างกลับ

## โครงไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `shared/src/combat/{stats,damage,skills,monsters,leveling,geometry}.ts` | ค่าพลัง สูตรดาเมจ สกิล ตารางมอนสเตอร์ EXP และการตรวจระยะ/มุม |
| `shared/src/maps/{field,zones}.ts` | แผนที่ทุ่ง และทะเบียนพื้นที่ |
| `server/src/world/World.ts` | ที่นั่งของทุกพื้นที่: หาบัญชี เตะ นับคน แชตรวม และเปิดห้อง |
| `server/src/rooms/ZoneRoom.ts` | แทน `TownRoom.ts` ใช้ได้ทุกพื้นที่ |
| `server/src/combat/{Fighter,MonsterBrain,FieldCombat}.ts` | สถานะต่อสู้ของผู้เล่น ความคิดมอนสเตอร์ และการตัดสินผลต่อ tick |
| `client/src/game/WorldScene.ts` | แทน `TownScene.ts` เปลี่ยนแผนที่ได้ |
| `client/src/game/{Creature,FloatingText,aim}.ts` | มอนสเตอร์บนจอ ตัวเลขดาเมจ และเมาส์ |
| `client/src/ui/{statusBar,skillBar}.ts` | HP มานา EXP และปุ่มสกิล |

---

### Task 1: กันเซฟเก่าทับเซฟใหม่ และเซฟเลเวล

**Files:** Modify `server/src/db/migrations.ts`, `server/src/characters/{repo,saver}.ts`, `server/src/rooms/TownRoom.ts`; Test `server/test/{saver,db,townRoom}.test.ts`

**Interfaces — Produces:**
```ts
type CharacterData = { accountId: string; zone: string; x: number; y: number;
  level: number; xp: number; hp: number | null; mana: number | null };   // null = เต็ม
interface CharacterRepo {
  peekZone(accountId: string): Promise<string>;                 // อ่านโดยไม่ยึดสิทธิ์
  claim(accountId: string): Promise<{ data: CharacterData; token: string }>;
  save(data: CharacterData, token: string): Promise<boolean>;   // false = มีเซิร์ฟเวอร์อื่นยึดสิทธิ์ไปแล้ว
}
class CharacterSaver { onLost(cb: (accountId: string) => void): void; /* load, update, flush เดิม */ }
```
- Migration 2: `alter table characters add column level integer not null default 1, add column xp integer not null default 0, add column hp real, add column mana real, add column save_token bigint not null default 0`
- `claim` ทำ `update ... set save_token = save_token + 1 ... returning` ในคำสั่งเดียว `save` มีเงื่อนไข `and save_token = $n`
- เซฟที่ถูกปฏิเสธต้องทิ้งข้อมูลค้างและไม่ลองใหม่ แล้วเตะผู้เล่นด้วย `CLOSE.REPLACED` ส่วน error ของฐานข้อมูลยังลองใหม่เหมือนเดิม
- `load` ขณะมีข้อมูลค้างใน process เดียวกันใช้ข้อมูลนั้นกับ token เดิม ไม่ claim ใหม่

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("เซิร์ฟเวอร์เก่าเซฟหลังเซิร์ฟเวอร์ใหม่โหลดแล้ว: ถูกปฏิเสธและเลเวลใหม่ยังอยู่", ...);
// saverA.load; saverB.load; B.update({level: 5}); B.flush; A.update({level: 4}); A.flush → DB level 5, A.onLost ถูกเรียก 1 ครั้ง, A.flushAll ครั้งต่อไปไม่เขียนอะไร
it("ฐานข้อมูลล่มระหว่างเซฟยังลองใหม่ ไม่ถือว่าเสียสิทธิ์", ...);
it("ออกแล้วเข้าใหม่ใน process เดิมระหว่างที่เซฟยังไม่สำเร็จ ได้ข้อมูลล่าสุดและเซฟต่อได้", ...);
it("ฐานข้อมูลจากช่วงที่ 1 อัปเกรดแล้วตัวละครเดิมเป็นเลเวล 1 ตำแหน่งเดิม", ...);   // รันเฉพาะ migration 1, ใส่ข้อมูล, แล้ว migrate
it("คำสั่งเซฟของโค้ดรุ่นก่อน (zone, x, y) ยังทำงานและไม่แตะเลเวล", ...);
it("ผู้เล่นที่เสียสิทธิ์เซฟถูกตัดด้วยรหัส REPLACED", ...);
```
- [ ] **Step 2:** `npx vitest run server/test/saver.test.ts server/test/db.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ดตาม Interfaces ข้างบน
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: save ownership token and level columns`

### Task 2: ค่าพลังและสูตรต่อสู้

**Files:** Create `shared/src/combat/{stats,damage,skills,monsters,leveling,geometry}.ts`; Modify `shared/src/index.ts`; Test `shared/test/{damage,leveling,geometry}.test.ts`

**Interfaces — Produces:**
```ts
interface Stats { hp; mana; atk; def; critChance; critDamage; dodge; lifesteal; penetration; attackSpeed; haste: number }  // สัดส่วน 1 = 100%
function playerStats(level: number): Stats;
type MonsterKind = "slime" | "wolf" | "goblin";
const MONSTERS: Record<MonsterKind, { name; speed; aggro; reach; windupMs; restMs; radius: number; ... }>;
function monsterStats(kind: MonsterKind, level: number): Stats;
type Hit = { kind: "hit" | "crit" | "dodge"; amount: number };
function rollHit(a: Stats, d: Stats, o: { multiplier: number; reduction?: number; undodgeable?: boolean; random: () => number }): Hit;
function lifestealHeal(dealt: number, a: Stats, o: { area: boolean; healedThisSecond: number }): number;
function attackIntervalMs(baseMs: number, attackSpeed: number): { ms: number; bonus: number };
function cooldownMs(baseMs: number, haste: number): number;
const SKILLS: readonly { id: "cleave" | "dash" | "guard"; name; level; mana; cooldownMs; ... }[];
const MAX_LEVEL = 10; function xpForKill(level): number; function addXp(c: { level; xp }, gained): { level; xp; levelsGained };
function inArc(from: Vec, angle: number, arc: number, range: number, target: Vec, radius: number): boolean;
```
ลำดับ เพดาน และส่วนเกินตามหัวข้อ "ค่าพลัง" ในแบบทุกข้อ ดาเมจปัดเป็นจำนวนเต็มอย่างน้อย 1 ความเร็วเดินยังไม่ทำจนมีของที่เพิ่มได้ในช่วงที่ 3

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("เกราะ 100 ลดดาเมจครึ่งหนึ่ง", ...);                         // ATK 100 → 50
it("เจาะเกราะ 100% เมินเกราะ และ 200% ได้ดาเมจเพิ่ม 50%", ...);  // 100, 150
it("คริติคอล 130% ติดเสมอ และบวกดาเมจคริติคอล 30%", ...);       // 150% → 180%
it("หลบหลีกหยุดที่ 40% และท่าที่หลบไม่ได้โดนเสมอ", ...);         // random 0.39 หลบ, 0.41 โดน แม้ dodge 0.9
it("ตั้งรับลดดาเมจครึ่งหนึ่งหลังคิดเกราะ", ...);
it("ดูดเลือด 200% ทำ 10 ฟื้น 20 แต่ไม่เกิน 25% ของ HP สูงสุดต่อวินาที และวงกว้างได้ครึ่งเดียว", ...);
it("ตีไม่เกิน 10 ครั้งต่อวินาที ส่วนเกินเป็นดาเมจ", ...);         // base 500: +400% → 100 ms โบนัส 0, +900% → 100 ms โบนัส 1 (ดาเมจ x2)
it("เร่งสกิล 100% เหลือครึ่ง และไม่ต่ำกว่า 200 ms", ...);
it("EXP ก้อนใหญ่อัปหลายเลเวลและเก็บเศษ เลเวล 10 แล้ว EXP เป็น 0", ...);
it("ฆ่า 5 ตัวต่อนาทีที่เลเวลเท่ากัน (ไม่เกิน 8): เลเวล 2 ใน 2 นาที เลเวล 10 ใน 120-180 นาที", ...);
it("นักดาบชนะมอนสเตอร์เลเวลเท่ากันตัวต่อตัวโดยเหลือ HP เกินครึ่ง ทุกชนิดทุกเลเวล", ...);   // จำลองยืนแลกกัน ไม่มีสกิล
it("มุมฟันนับข้ามเส้น ±180° และนับขอบตัวมอนสเตอร์", ...);
```
- [ ] **Step 2:** รันสามไฟล์ Expected: FAIL
- [ ] **Step 3:** เขียนสูตรและตารางตามหัวข้อ "ตัวเลขสมดุล" ถ้าเทสต์สมดุลไม่ผ่าน ให้ปรับตัวเลขในตารางและจดเป็น ruling
- [ ] **Step 4:** `npm test` Expected: PASS
- [ ] **Step 5: Commit** `feat: stats, damage and leveling rules`

### Task 3: หลายพื้นที่และประตู

**Files:** Create `shared/src/maps/{field,zones}.ts`, `server/src/world/World.ts`, `server/src/rooms/ZoneRoom.ts`; Delete `server/src/rooms/TownRoom.ts`; Modify `shared/src/maps/{types,town}.ts`, `shared/src/{constants,protocol}.ts`, `server/src/{app,main}.ts`, `server/src/auth/routes.ts`, `server/src/chat/adminCommands.ts`, `client/src/net/{api,connection}.ts`, `client/src/{main,ui/overlay}.ts`; `client/src/game/TownScene.ts` → `WorldScene.ts`; Test `server/test/zones.test.ts`, `shared/test/field.test.ts`, `client/test/connection.test.ts`

**Interfaces — Produces:**
```ts
type ZoneId = "town" | "field";
interface MapGate { x; y; text: string; to?: { zone: ZoneId; x: number; y: number } }     // ไม่มี to = ยังปิด
interface SpawnArea { kind: MonsterKind; level: [number, number]; count: number; x; y; w; h: number }  // หน่วยช่อง
interface GameMap { /* เดิม */ spawns: SpawnArea[]; safe?: { x; y; radius: number } }
const ZONES: Record<ZoneId, GameMap>;
CLOSE.TRAVEL = 4103; CLOSE.WRONG_ZONE = 4104;
// ไคลเอนต์ → เซิร์ฟเวอร์: "use" {}            POST /api/enter → { zone: ZoneId }
class World { seats(): Iterable<Seat>; kickAccount(id, code): void; broadcastChat(e: ChatEvent): void; ensureZone(z: ZoneId): Promise<void> }
class WorldScene { showZone(zone: ZoneId): void }
```
- **เข้าเกม:** ไคลเอนต์เรียก `/api/enter` ก่อนทุกครั้ง เซิร์ฟเวอร์อ่านพื้นที่จากเซฟที่ค้างในหน่วยความจำก่อน ถ้าไม่มีจึงอ่านฐานข้อมูล เปิดห้องถ้ายังไม่มี แล้วไคลเอนต์ join ห้องชื่อนั้น
- **ข้ามประตู:** กด E ในระยะ 2.5 ช่อง → เซิร์ฟเวอร์เอาที่นั่งออกก่อน เขียนพื้นที่ใหม่ลงเซฟ แล้วปิดด้วย `TRAVEL` → ไคลเอนต์วนเข้าเกมใหม่ทันทีพร้อมข้อความ `กำลังเดินทาง...` รีเฟรชจังหวะไหนก็เข้าพื้นที่ที่ถูกเพราะยึดตามเซฟ
- join ห้องที่ไม่ตรงกับเซฟได้ `WRONG_ZONE` และไคลเอนต์เรียก `/api/enter` ใหม่
- เมืองเปิดตลอด ทุ่งปิดเองเมื่อว่าง `ensureZone` ที่เรียกพร้อมกันต้องได้ห้องเดียว
- เพดานผู้เล่น ล็อกอินซ้อน แชต จำนวนออนไลน์ และคำสั่งผู้ดูแล นับรวมทุกพื้นที่
- **ทุ่ง:** 96x64 ช่อง ชื่อ `ทุ่งรอบเมือง` ประตูเมืองอยู่ขอบเหนือ เขตปลอดภัยรัศมี 96 หน่วยหน้าประตู สไลม์ 12 ตัวด้านเหนือ หมาป่า 12 ตัวตรงกลาง ก็อบลิน 10 ตัวในค่ายด้านใต้ที่มีคบเพลิง มีบึง ป่า สุสานร้าง และถนนนำจากประตูถึงค่าย

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("กด E ที่ประตูเมือง แล้วเข้าใหม่อยู่ในทุ่งหน้าประตู และเซฟเป็น field", ...);
it("กด E ไกลจากประตู หรือที่ประตูหอคอยซึ่งยังปิด ไม่มีผล", ...);
it("join ทุ่งทั้งที่เซฟอยู่เมือง ถูกปฏิเสธด้วย WRONG_ZONE", ...);
it("หลุดทันทีหลังกด E แล้วเข้าใหม่ มีตัวเดียวและอยู่ในทุ่ง", ...);
it("ล็อกอินซ้อนจากอีกพื้นที่ ตัวเก่าหลุดด้วย REPLACED", ...);
it("แชตจากเมืองถึงคนในทุ่ง และ /ban เตะคนในทุ่งได้", ...);
it("เรียก /api/enter พร้อมกัน 5 คนไปทุ่ง ได้ห้องเดียว และห้องปิดเมื่อว่าง", ...);
it("ไคลเอนต์รุ่น 2 ที่ join town ได้ 401", ...);
it("ปลายทางของทุกประตูเดินได้ และจากจุดเกิดถึงทุกช่องที่เดินได้ในทุกพื้นที่", ...);
it("พื้นที่เกิดของมอนสเตอร์ทุกกลุ่มมีที่ว่างพอ และอยู่นอกเขตปลอดภัย", ...);
it("ปิดด้วย TRAVEL แล้วเข้าใหม่ทันทีโดยไม่รอ และแสดงว่ากำลังเดินทาง", ...);   // connection.test
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** ย้าย `TownRoom` เป็น `ZoneRoom` + `World` โดยเทสต์เดิมทั้งหมดยังผ่าน แล้วเพิ่มประตูและทุ่ง
- [ ] **Step 4:** `WorldScene.showZone` ทำลายฉากเดิมทั้งหมดแล้วสร้างใหม่ ใช้ภาพและธีม `mistkeep` ร่วมกัน เทสต์ e2e: เดินไปประตู กด E เห็น `ทุ่งรอบเมือง` กด E กลับ เห็น `เมืองปราสาทหมอก` และรีเฟรชในทุ่งแล้วยังอยู่ในทุ่ง
- [ ] **Step 5:** `npm test`, `npm run typecheck`, `npm run e2e` Expected: PASS
- [ ] **Step 6: Commit** `feat: zones, gates and the field`

### Task 4: มอนสเตอร์ ฟันธรรมดา EXP และความตาย

**Files:** Create `server/src/combat/{Fighter,MonsterBrain,FieldCombat}.ts`; Modify `server/src/rooms/{ZoneRoom,schema}.ts`, `shared/src/protocol.ts`; Test `server/test/{monsterBrain,combat}.test.ts`

**Interfaces — Produces:**
```ts
// ไคลเอนต์ → เซิร์ฟเวอร์: "aim" { angle: number; attacking: boolean }   ส่งเมื่อเปลี่ยน ไม่เกิน 10 ครั้ง/วินาที
// state เพิ่ม: Player { level, hp, maxHp, dead }, monsters: Map<string, { kind, level, x, y, facing, hp, maxHp, pose: "walk" | "attack" | "return" }>
// เซิร์ฟเวอร์ → ทุกคนในห้อง: "fx" FxEvent[] รวมต่อ tick
type FxEvent = { t: "swing"; id: string; angle: number; skill?: 1 | 2 | 3 }
  | { t: "hit"; from: string; to: string; kind: Hit["kind"]; amount: number }
  | { t: "die"; id: string } | { t: "level"; id: string; level: number };
// เซิร์ฟเวอร์ → ตัวเอง: "self" { mana, maxMana, xp, xpNext, cooldowns: [number, number, number] }  เมื่อเปลี่ยน ไม่เกิน 5 ครั้ง/วินาที
class FieldCombat { constructor(map: GameMap, o: { random: () => number }); tick(now: number, fighters: Fighter[]): FxEvent[] }
```
- เซิร์ฟเวอร์ฟันให้เองทุกครั้งที่ `attacking` และพ้นช่วงเวลา จึงไม่ขึ้นกับจังหวะเน็ต
- มอนสเตอร์: เดินเล่น → ไล่ → ง้าง → ตี → พัก และกลับจุดเกิดเมื่อไกลเกิน ตีโดนเมื่อเป้ายังอยู่ในระยะตอนสิ้นสุดการง้าง เดินด้วยกติกาชนเดียวกับผู้เล่น ติดเกิน 2 วินาทีให้กลับ เว้นระยะไม่ซ้อนกัน ไม่เข้าเขตปลอดภัย และหยุดคิดเมื่อไม่มีผู้เล่นในระยะ 400 หน่วย
- รางวัล: ทุกบัญชีที่ทำดาเมจอย่างน้อย 10% ของ HP สูงสุดได้ EXP เต็ม ล้างยอดเมื่อมอนสเตอร์กลับจุดเกิด
- อัปเลเวล: HP และมานาเต็ม แล้วเซฟทันที
- ตาย: เซฟเป็นเมืองด้วย HP เต็มทันที นอนอยู่ 3 วินาที แล้วปิดด้วย `TRAVEL` ระหว่างนั้นขยับหรือตีไม่ได้

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("สไลม์ไม่ยุ่งจนโดนตี หมาป่าไล่เมื่อเข้าระยะ 80", ...);
it("เดินออกจากระยะระหว่างง้าง แล้วไม่โดน", ...);
it("ลากเกิน 200 หน่วย มอนสเตอร์กลับ ฟื้นเต็ม ตีไม่เข้า และล้างยอดดาเมจ", ...);
it("มอนสเตอร์ไม่เข้าเขตปลอดภัย ไม่ทะลุกำแพง ตลอด 60 วินาทีจำลอง", ...);
it("ตายแล้วเกิดใหม่ใน 10 วินาที", ...);
it("กดฟันค้าง 2 วินาทีได้ฟัน 4 ครั้ง ส่ง aim ถี่แค่ไหนก็ไม่เร็วขึ้น", ...);
it("ฟันโดนเฉพาะตัวในมุม 120° และระยะ", ...);
it("สองคนทำ 90/10 ได้ EXP เต็มทั้งคู่ คนที่ทำ 9% ไม่ได้", ...);
it("ฆ่าพร้อมกันใน tick เดียว ได้ EXP คนละครั้ง และ HP ต่ำสุดคือ 0", ...);
it("อัปเลเวลแล้ว HP เต็ม และฐานข้อมูลเป็นเลเวลใหม่ทันที", ...);
it("ตายแล้วเซฟเป็นเมือง HP เต็ม แม้ปิดเกมทันที", ...);
it("ผู้เล่นที่เน็ตหลุดไม่ถูกตีและมอนสเตอร์เลิกไล่", ...);
it("HP ฟื้นหลังไม่สู้ 5 วินาที", ...);
it("aim ที่ angle เป็น NaN, Infinity หรือข้อความ ถูกทิ้ง", ...);
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียนให้ `FieldCombat` ไม่รู้จัก Colyseus รับเวลาและตัวสุ่มจากภายนอก `ZoneRoom` คัดลอกผลลง schema
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: monsters, basic attacks, experience and death`

### Task 5: สกิลนักดาบ

**Files:** Modify `shared/src/{movement,protocol}.ts`, `server/src/rooms/{ZoneRoom,inputQueue}.ts`, `server/src/combat/{Fighter,FieldCombat}.ts`, `client/src/game/prediction.ts`; Test `server/test/skills.test.ts`, `shared/test/movement.test.ts`, `client/test/prediction.test.ts`

**Interfaces — Produces:**
```ts
// "skill" { slot: 1 | 3; angle: number }     กดก่อนคูลดาวน์หมดไม่เกิน 250 ms ให้ใช้ทันทีที่พร้อม
type MoveInput = { seq; dx; dy; dash?: number };   // dash = มุมพุ่ง สกิล 2 อยู่ในลำดับการเดินเพื่อให้เดินล่วงหน้าตรงกัน
const DASH = { ticks: 4, step: 16 };
function stepInput(map: Grid, pos: Vec, input: Pick<MoveInput, "dx" | "dy" | "dash">): Vec;   // ใช้ทั้งสองฝั่ง
```
- การพุ่งขยับทีละไม่เกิน 4 หน่วยเพื่อไม่ข้ามกำแพงบาง เซิร์ฟเวอร์ตรวจเลเวล มานา และคูลดาวน์ที่ก้าวแรก ถ้าไม่ผ่านถือเป็นก้าวเดินธรรมดา ไคลเอนต์ถูกดึงกลับเอง

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("พุ่งใส่กำแพง น้ำ และขอบแผนที่จาก 16 มุม ทุกจุดในเมืองและทุ่ง ไม่เคยจบในที่ที่เดินไม่ได้", ...);
it("พุ่งในที่โล่งได้ 64 หน่วย และโดนมอนสเตอร์ตัวละครั้ง", ...);
it("ส่งก้าวพุ่งเกิน 4 ก้าว หรือพุ่งซ้ำระหว่างคูลดาวน์ ไม่ได้ระยะเพิ่ม", ...);
it("เลเวลไม่ถึงหรือมานาไม่พอ ใช้ไม่ได้และไม่เสียมานา", ...);
it("ฟันกว้างโดนด้านข้างที่ฟันธรรมดาไม่โดน และดาเมจ x1.6", ...);
it("ตั้งรับลดดาเมจครึ่งหนึ่ง 4 วินาทีแล้วหมด", ...);
it("กดสกิลก่อนหมดคูลดาวน์ 200 ms ได้ใช้ กดก่อน 400 ms ไม่ได้", ...);
it("เดินล่วงหน้าขณะพุ่งตรงกับเซิร์ฟเวอร์ และถ้าถูกปฏิเสธกลับมาตำแหน่งเซิร์ฟเวอร์", ...);
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียนตาม Interfaces
- [ ] **Step 4:** `npm test` Expected: PASS
- [ ] **Step 5: Commit** `feat: swordsman skills`

### Task 6: ภาพ การควบคุม และหน้าจอ

**Files:** Create `client/src/game/{Creature,FloatingText,aim}.ts`, `client/src/ui/{statusBar,skillBar}.ts`; Modify `tools/art/build.py`, `client/public/art/**`, `client/src/game/{Avatar,WorldScene,keyboard,walkCycle}.ts`, `client/src/ui/{hud,settings}.ts`, `client/src/{main.ts,style.css}`; Test `client/test/{credits,keyboard,aim,hudFormat}.test.ts`, `e2e/smoke.spec.ts`

**Interfaces — Produces:**
```ts
// ภาพ: knight/*.png เพิ่มแถว 8-11 ฟัน แถว 12 ล้ม, knight/sword-{slash,walk}-{front,back}.png,
//      monsters/{wolf,goblin}.png, monsters-sa/slime.png ช่อง 64 พิกเซล 8 คอลัมน์ แถว 0-3 เดิน 4-7 ตี 8-11 ตาย (ขึ้น ซ้าย ลง ขวา)
class Aim { constructor(target: HTMLElement); enabled: boolean; readonly attacking: boolean; angleFrom(player: Vec, camera): number }
class Keyboard { onPress(cb: (code: "KeyE" | "Digit1" | "Digit2" | "Digit3") => void): void }
function formatNumber(n: number): string;                                 // 950 → "950", 1200 → "1.2K", 3400000 → "3.4M"
```
- ท่าฟันของตัวเองเล่นทันทีที่กด ตัวเลขดาเมจแสดงเมื่อเซิร์ฟเวอร์ยืนยัน: ขาว, คริติคอลสีทองใหญ่กว่า, โดนตีสีแดง, หลบได้ขึ้น `หลบ!`
- สไลม์ไม่มีท่าตาย ให้ยุบตัวและจาง เปิด "ลดการเคลื่อนไหว" แล้วตัวเลขไม่ลอยและจอไม่สั่น
- ตัวเราหันตามปุ่มหรือทิศที่ฟันทันที ไม่รอเซิร์ฟเวอร์ (แก้เรื่องค้าง M1) แถบความสว่างไม่เด้งหลังเปลี่ยนรหัสผ่าน (แก้ M2)
- หน้าจอ: HP มานา เลเวลซ้ายบน สกิล 3 ช่องซ้ายล่างพร้อมคูลดาวน์และเลเวลที่ปลดล็อก EXP ล่าง แถบ HP เหนือหัวมอนสเตอร์ที่บาดเจ็บพร้อมชื่อและเลเวล ช่องแชตต้องไม่ทับสกิล

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("แชตหรือตั้งค่าเปิด หน้าต่างเสียโฟกัส หรือปล่อยเมาส์นอกจอ แล้ว attacking เป็น false", ...);
it("ปุ่ม 1 2 3 E ทำงานด้วยแป้นพิมพ์ไทย ค้างปุ่มไม่ยิงซ้ำ และไม่ทำงานขณะพิมพ์", ...);
it("เล็งถูกทิศแม้กล้องชนขอบแผนที่", ...);
it("ย่อตัวเลข 950, 1200, 3400000", ...);
it("ทุกภาพใหม่มีเครดิต และภาพรวมไม่เกิน 3 MB", ...);
// e2e
test("ออกทุ่ง ฟันสไลม์จนตาย เห็นตัวเลขดาเมจและ EXP เพิ่ม รีเฟรชแล้ว EXP ยังอยู่", ...);
test("เปิดแชตขณะฟันค้างแล้วหยุดฟัน", ...);
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** สร้างภาพด้วย `build.py` แล้วเปิดดูแผ่นภาพทุกแผ่นก่อนต่อเข้าเกม
- [ ] **Step 4:** เขียนการแสดงผลและการควบคุม แล้วถ่ายภาพจริงของทุกท่าและทุกทิศ แก้จุดที่ลอยหรือขาด
- [ ] **Step 5:** `npm test`, `npm run typecheck`, `npm run e2e` Expected: PASS
- [ ] **Step 6: Commit** `feat: combat visuals, controls and status bars`

### Task 7: วัดผล ลองเล่น และเตรียมให้เจ้าของดู

**Files:** Modify `client/src/dev/crowd.ts`, `README.md`, `CLAUDE.md`; Create `server/dev/bots.ts` (ไม่อยู่ใน build)

- [ ] **Step 1:** บอต 20 ตัวเดินและสู้ในทุ่ง 45 วินาที วัด: เวลาต่อ tick ของเซิร์ฟเวอร์ p99 ไม่เกิน 10 ms, ข้อมูลออกต่อผู้เล่นไม่เกิน 15 KB ต่อวินาที, หน่วยความจำไม่โตต่อเนื่อง
- [ ] **Step 2:** `?crowd=20` ในทุ่งพร้อมมอนสเตอร์ 34 ตัวที่ 1920x1080: เฉลี่ยไม่เกิน 16.7 ms ต่อภาพ
- [ ] **Step 3:** เล่นจริงตั้งแต่เลเวล 1 ถึง 3 ในเบราว์เซอร์ จดจำนวนตัวต่อนาที และรายงานเทียบกับที่ประมาณไว้ 5 ตัว
- [ ] **Step 4:** README: ปุ่มควบคุม วิธีรันบอต ช่วงปัจจุบัน และหมายเหตุว่าหลัง Rollback ผู้เล่นต้องรีเฟรช CLAUDE.md: ลบข้อ "กันเซฟเก่าทับ" ที่ทำแล้ว และเพิ่มกติกาเลขสิทธิ์เซฟ
- [ ] **Step 5:** ภาพหน้าจอและคลิปต่อสู้ใน `.superpowers/shots/phase-2/`
- [ ] **Step 6: Commit** `docs: phase 2 notes and load test`

## เกณฑ์จบช่วงที่ 2

- [ ] `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` ผ่านทั้งหมด
- [ ] เปิดเซิร์ฟเวอร์จาก `main` และจาก branch นี้พร้อมกันบนฐานข้อมูลทดสอบเดียวกัน: เซิร์ฟเวอร์เก่าเซฟทีหลังแล้วเลเวลไม่เปลี่ยน และแท็บเก่าโหลดใหม่เองแล้วเล่นต่อได้
- [ ] ย้อนกลับไปใช้โค้ด `main` กับฐานข้อมูลที่ migrate แล้ว: เข้าเกมได้ กลับมาเวอร์ชันใหม่แล้วเลเวลยังอยู่
- [ ] ผู้ตรวจใหม่หนึ่งคนอ่านทั้ง branch แล้วแก้ข้อสำคัญ
- [ ] ส่งภาพ คลิป และตัวเลขสมดุลให้เจ้าของดู **แล้วหยุดรออนุมัติก่อน merge หรือ push**
