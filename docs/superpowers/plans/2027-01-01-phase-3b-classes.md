# ช่วงที่ 3B นักธนูและนักเวท Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เลือกเล่นเป็นนักดาบ นักธนู หรือนักเวทได้ แต่ละอาชีพมีท่าโจมตี สกิล 3 ท่า ค่าพลัง และภาพของตัวเอง ตัวละครเดิมเลือกได้หนึ่งครั้งโดยเลเวล ของ และทองอยู่ครบ

**Architecture:** ตัวเลขทุกอาชีพอยู่ใน `shared/src/combat/jobs.ts` เซิร์ฟเวอร์จำลองลูกธนูและลูกไฟทีละ tick ใน `FieldCombat` แล้วส่งแค่เหตุการณ์ "ยิงออก" กับ "จบที่ตรงนี้" ให้ไคลเอนต์วาดเอง ไม่ใส่ใน state ที่ sync อาชีพเก็บเป็นคอลัมน์ใหม่ที่เป็น null ได้ และเซฟผ่าน `CharacterSaver` เหมือนเดิม

**Tech Stack:** ของเดิมทั้งหมด ไม่เพิ่ม dependency

**Spec:** `docs/superpowers/specs/2026-12-30-web-mmorpg-design.md` (อาชีพและสกิล ค่าพลัง) และ `docs/superpowers/specs/2026-12-31-dark-fantasy-art-design.md` (หัวข้อ 5)

## ให้เจ้าของดูก่อนอนุมัติ

![นักธนู นักเวท และไอคอนอาวุธ](images/phase-3b-classes.png)

ภาพตัวละครจากชุดเดียวกับอัศวิน (OGA-BY 3.0) ไอคอนจาก Dungeon Crawl Stone Soup (CC0) สีผ้าคลุมต่างกันตามชื่อผู้เล่นเหมือนอัศวิน

### สามอาชีพ

| | นักดาบ (ค่าเดิม) | นักธนู | นักเวท |
|---|---|---|---|
| HP / เกราะ ที่เลเวล 8 | 260 / 22 | 200 / 12.6 | 166 / 8.4 |
| โจมตีธรรมดา | ฟันรอบตัว 0.5 วินาที | ธนู ระยะ 8 ช่อง 0.6 วินาที | ลูกพลัง ระยะ 7.5 ช่อง 0.8 วินาที ×1.2 |
| พิเศษ | | หลบหลีก 8% | เจาะเกราะ 10% มานามากกว่า |
| สกิล 1 (เลเวล 1) | ฟันกว้าง | **ยิงทะลุ** โดนทุกตัวในแนว 12 ช่อง ×1.8 | **ลูกไฟ** ระเบิดรัศมี 2 ช่อง ×2 |
| สกิล 2 (เลเวล 3) | พุ่งชน | **กระโดดถอย** 4 ช่อง | **วาร์ป** 5 ช่องทันที ผ่านมอนสเตอร์ได้ ไม่ทะลุกำแพง |
| สกิล 3 (เลเวล 6) | ตั้งรับ | **ฝนธนู** วงรัศมี 2.5 ช่อง 5 ระลอกใน 2 วินาที ระลอกละ ×0.6 | **วงน้ำแข็ง** รอบตัว 3.5 ช่อง ×1.2 และเดินช้าลง 50% 3 วินาที |
| สู้ก็อบลินเลเวล 8 ตัวเดียว ไม่ใส่ของ | ฆ่าใน 4.5 วินาที โดนตี 8 ทีตาย | 5.4 วินาที โดน 6 ทีตาย | 4.8 วินาที โดน 5 ทีตาย |

ตัวเลขแถวสุดท้ายคำนวณจากสูตร ไม่ได้รันจำลอง เจ้าของเล่นทดสอบเอง

### สิ่งที่ผมเลือกให้ (แก้ได้)
1. **นักธนูและนักเวทต้องหยุดเดินจึงยิงธรรมดาได้** แบบแครี่ใน LoL เหตุผล: ตัวละครเดินเร็วกว่ามอนสเตอร์ทุกชนิด ถ้าเดินไปยิงไปได้จะไม่มีทางโดนตี หยุดนิ่ง 0.15 วินาทีก็ยิง จึงยิงสลับเดินถอยได้แต่หมาป่าจะค่อยๆ ตามทัน สกิลใช้ตอนเดินได้ นักดาบเหมือนเดิม
2. **สกิลไปทางหน้าตัวละคร** ตามที่เจ้าของเลือกไว้ ฝนธนูลงที่มอนสเตอร์ใกล้สุดด้านหน้า ถ้าไม่มีลงห่างไป 5.5 ช่อง กระโดดถอยไปทางที่กดเดิน ถ้ายืนอยู่จะถอยไปด้านหลัง
3. **ต้นไม้และกำแพงบังกระสุน** น้ำไม่บัง ออโต้จะไม่เล็งตัวที่ยิงไม่ถึง
4. **ยิงจากเขตปลอดภัยหน้าประตูไม่ได้** รวมถึงท่าของนักดาบ กันยืนเก็บเลเวลฟรี
5. **เลือกอาชีพในเมือง กดยืนยันสองครั้ง** ตัวละครเดิมที่ยังไม่เลือกเล่นเป็นนักดาบต่อได้ไม่บังคับ เลือกแล้วเปลี่ยนได้ตอนตื่นพลังตามแบบเดิม
6. **คำสั่งผู้ดูแล `/reclass ชื่อ`** ให้คนที่ออนไลน์เลือกอาชีพใหม่ได้ เจ้าของใช้ลองครบทุกอาชีพ ต้องตั้ง `ADMIN_USERNAME` ใน Render ก่อน
7. **คำสั่งผู้ดูแล `/giveexp ชื่อ จำนวน`** [เจ้าของขอ] ให้ EXP กับคนที่ออนไลน์ รวมถึงตัวเอง ครั้งละ 1 ถึง 100,000 (จากเลเวล 1 ถึง 10 ใช้ 62,510) เลเวลขึ้นหลายขั้นได้ในครั้งเดียว คนที่ได้รับเห็นข้อความในแชต
8. **อาวุธชิ้นเดียวใช้ได้ทุกอาชีพ** แต่ชื่อและไอคอนเปลี่ยนตามอาชีพของคนถือ เช่น "ดาบยาว" ของนักดาบคือ "ธนูยาว" ของนักธนู ค่าพลังเท่ากัน

```
+--------------------- เลือกอาชีพ ---------------------+
|  [ภาพ]            [ภาพ]            [ภาพ]             |
|  นักดาบ           นักธนู           นักเวท            |
|  อึด ระยะประชิด    เร็ว ระยะไกล      แรง บอบบาง        |
|  อึด  #####       อึด  ###         อึด  ##           |
|  แรง  ###         แรง  ###         แรง  #####        |
|  ระยะ #           ระยะ #####       ระยะ ####         |
|  1 ฟันกว้าง ...    1 ยิงทะลุ ...      1 ลูกไฟ ...        |
|  [เลือก]          [เลือก]          [เลือก]            |
|  เลือกแล้วเปลี่ยนได้อีกครั้งตอนตื่นพลัง   [ไว้ทีหลัง]     |
+------------------------------------------------------+
```

**ยังไม่อยู่ในช่วงนี้:** ตื่นพลังและเปลี่ยนอาชีพเอง, แผนที่และมอนสเตอร์ใหม่, ค่าความเร็วเดินบนของ, ของที่เห็นบนตัวละคร

## Global Constraints

- `GAME_VERSION = 7`
- เพิ่มเฉพาะ migration `id: 4`: `alter table characters add column job text` ไม่มีค่าเริ่มต้น null หมายถึงยังไม่เลือก ห้ามแก้รายการเดิม เซิร์ฟเวอร์รุ่นเก่าไม่แตะคอลัมน์นี้ อาชีพจึงไม่หายหลัง Rollback
- เซฟผ่าน `CharacterSaver` เท่านั้น เซิร์ฟเวอร์ตัดสินการโดน ระยะ และจุดลงของสกิล ไคลเอนต์ส่งแค่มุม
- การเดินใช้ `stepInput` ตัวเดียวกันทั้งสองฝั่ง ไคลเอนต์เดินล่วงหน้าแล้วต้องตรงกับเซิร์ฟเวอร์
- ค่าของนักดาบทั้งหมดไม่เปลี่ยน
- ฟังก์ชันที่สุ่มรับ `random: () => number`
- ห้าม log โทเคน รหัสผ่าน หรือ error ของ Colyseus ทั้งก้อน
- ข้อความเป็นไทย ความต่างสีอย่างน้อย 4.5:1 ภาพใหม่ต้องมีเครดิต ใส่ชื่อได้ ห้ามใส่อีเมล
- ทำใน branch `phase-3b-classes` ห้าม push จนกว่าเจ้าของอนุมัติ

## Review Focus

1. **ยิงแล้วออกจากห้อง ตาย หรือข้ามประตูก่อนกระสุนถึง:** กระสุนและฝนธนูของคนนั้นหายไป ไม่ให้รางวัลคนที่ไม่อยู่ และไม่ทำให้เซิร์ฟเวอร์พัง (Task 3)
2. **ยิงจากเขตปลอดภัยหรือจากหลังต้นไม้:** ไม่มีดาเมจ ไม่มีทางเก็บเลเวลโดยมอนสเตอร์ทำอะไรไม่ได้ (Task 3)
3. **วาร์ปชิดกำแพง มุมแผนที่ หรือตอนแลค:** ไม่ติดในของแข็ง และตำแหน่งสองฝั่งตรงกัน (Task 1, 5)
4. **เลือกอาชีพซ้ำ กดสองแท็บ หรือส่งข้อความปลอม:** ได้ครั้งเดียว และไม่หายเมื่อเซิร์ฟเวอร์รีสตาร์ตทันทีหลังเลือก (Task 2)
5. **เปลี่ยนค่าพลังตอนเลือกอาชีพขณะใส่ของ:** HP และมานาไม่เกินค่าสูงสุดใหม่ ของที่ใส่ยังนับ (Task 2)

---

### Task 1: กติกาของอาชีพ

**Files:**
- Create: `shared/src/combat/jobs.ts`, `shared/test/jobs.test.ts`
- Modify: `shared/src/combat/{skills,stats}.ts`, `shared/src/movement.ts`, `shared/src/maps/types.ts`, `shared/src/protocol.ts`, `shared/src/constants.ts`, `shared/src/index.ts`, `shared/test/damage.test.ts`

**Interfaces — Produces:**
```ts
export const JOBS = ["sword", "archer", "mage"] as const;
export type Job = (typeof JOBS)[number];
/** ค่าใน state และฐานข้อมูลที่ไม่รู้จักหรือว่าง เล่นเป็นนักดาบ */
export const jobOf = (saved: string | null): Job;
export const JOB_INFO: Record<Job, { name: string; summary: string; bars: { tough: number; power: number; reach: number } }>;
export const playerStats = (level: number, job?: Job /* "sword" */): Stats;
/** แทน SKILLS เดิม ลำดับคือช่อง 1-3 */
export const SKILLS: Record<Job, readonly [Skill, Skill, Skill]>; // { id, name, level, mana, cooldownMs }
export const LEAP: Record<Job, { ticks: number; step: number }>; // sword 4x16, archer 4x16, mage 1x80
export const ATTACK: Record<Job, { intervalMs: number; range: number; multiplier: number; shot?: ShotKind }>;
export type ShotKind = "arrow" | "pierce" | "bolt" | "fireball";
export const SHOTS: Record<ShotKind, { speed: number; range: number; radius: number; multiplier: number; pierce?: true; burst?: number }>;
export const RAIN = { radius: 40, ahead: 90, reach: 130, waves: 5, everyMs: 400, multiplier: 0.6 };
export const ICE = { radius: 56, multiplier: 1.2, slow: 0.5, ms: 3000 };
export const STILL_MS = 150;
/** จุดนี้หยุดกระสุนหรือไม่ ของแข็งทุกอย่างยกเว้นน้ำ */
export const stopsShot = (map: GameMap, at: Vec): boolean;
export const clearShot = (map: GameMap, from: Vec, to: Vec): boolean;
// stepInput(map, pos, input, job?: Job)
```

| ค่า | นักธนู | นักเวท |
|---|---|---|
| hp / mana | 80+15l / 45+5l | 70+12l / 70+9l |
| atk / def | 9+1.8l / 3+1.2l | 11+2.3l / 2+0.8l |
| dodge / penetration | 0.08 / 0 | 0.03 / 0.10 |
| โจมตี | 600 ms `arrow` speed 320 range 130 radius 3 ×1 | 800 ms `bolt` speed 240 range 120 radius 4 ×1.2 |
| สกิล 1 | `pierce` มานา 10 คูลดาวน์ 4 วิ speed 400 range 200 ×1.8 | `fireball` มานา 14 คูลดาวน์ 4 วิ speed 200 range 150 burst 32 ×2 |
| สกิล 2 | มานา 15 คูลดาวน์ 6 วิ | มานา 18 คูลดาวน์ 7 วิ |
| สกิล 3 | มานา 25 คูลดาวน์ 12 วิ | มานา 25 คูลดาวน์ 12 วิ |

ค่าคริติคอล 5% และฟื้นฟู 0.5% เท่ากันทุกอาชีพ

`FxEvent` เพิ่ม (`GAME_VERSION = 7`):
```ts
| { t: "shot"; id: number; from: string; kind: ShotKind; x: number; y: number; angle: number }
| { t: "shotEnd"; id: number; x: number; y: number; burst?: number }
| { t: "area"; kind: "rain" | "ice"; x: number; y: number; radius: number; ms: number }
```

- [ ] **Step 1: เขียนเทสต์ให้ล้มก่อน** ใน `jobs.test.ts`
  - "ค่านักดาบไม่เปลี่ยน": `playerStats(8)` เท่ากับ `{hp: 260, mana: 85, atk: 26, def: 22, dodge: 0.03}` (toMatchObject) และ `SKILLS.sword` ชื่อ มานา คูลดาวน์เท่าเดิมทั้งสามท่า
  - "นักธนูและนักเวทเลเวล 8": hp 200 และ 166, atk 23.4 และ 29.4 (toBeCloseTo), dodge 0.08, penetration 0.1
  - "`jobOf`": `null`, `""`, `"ninja"` ได้ `"sword"`; `"mage"` ได้ `"mage"`
  - "วาร์ป 80 หน่วยในหนึ่งก้าว และหยุดก่อนกำแพงที่ห่าง 40": ผลไม่อยู่ใน `isBlocked` และไม่เกินกำแพง ทำครบ 8 ทิศ
  - "น้ำไม่บังกระสุน ต้นไม้บัง": ใช้ `buildMap` แถวที่มี `~` และ `F`
  - ขยายเทสต์สมดุลเดิมใน `damage.test.ts` ให้ครบ 3 อาชีพ: จำนวนครั้งที่ต้องโจมตี 3-9 ครั้ง และเวลาฆ่าของทุกอาชีพไม่เร็วกว่านักดาบ และช้ากว่าไม่เกิน 45% (ได้ระยะแลกกับความเร็วฆ่า)
- [ ] **Step 2:** `npx vitest run shared/test/jobs.test.ts` Expected: FAIL หาโมดูลหรือค่าไม่พบ
- [ ] **Step 3:** เขียนตามตาราง แก้จุดที่ใช้ `SKILLS[slot-1]`, `DASH.ticks/step`, `BASIC_ATTACK.intervalMs` ให้รับอาชีพ โดยค่าเริ่มต้นเป็นนักดาบ
- [ ] **Step 4:** `npm run typecheck` และ `npx vitest run` Expected: ผ่านทั้งหมด
- [ ] **Step 5:** commit `feat: class stats, skills and shot rules`

### Task 2: เซฟและเลือกอาชีพ

**Files:**
- Modify: `server/src/db/migrations.ts`, `server/src/characters/repo.ts`, `server/src/combat/Fighter.ts`, `server/src/rooms/{ZoneRoom,schema}.ts`, `server/src/chat/adminCommands.ts`, `README.md`, `client/src/net/connection.ts` (PlayerView.job)
- Test: `server/test/{db,saver,zoneRoom,fieldRoom,adminCommands}.test.ts` (เทสต์ในเมืองต้องอยู่ก่อนข้อสุดท้ายของ `zoneRoom.test.ts` เพราะข้อนั้นปิดเซิร์ฟเวอร์)

**Interfaces:**
- Consumes: `jobOf`, `playerStats(level, job)`
- Produces: `CharacterData.job: string | null`; `Player.job: string` ("" = ยังไม่เลือก); `Fighter.job: Job`; `Fighter.chooseJob(job: Job): void` (คำนวณค่าพลังใหม่ HP และมานาเต็ม); ข้อความ `"job"` `{ job: Job }`; `AdminContext.reclass(name: string): boolean`; `AdminContext.giveXp(name: string, amount: number): number | undefined` (คืนเลเวลหลังได้รับ `undefined` = ไม่ออนไลน์หรือกำลังย้ายห้อง)

`/reclass` และ `/giveexp` ใช้กับตัวเองได้ ส่วน `/mute /unmute /ban /unban /resetpw` ยังห้ามใช้กับตัวเองเหมือนเดิม `/giveexp` เรียก `Fighter.gainXp` เส้นทางเดียวกับการฆ่ามอนสเตอร์ จึงเซฟผ่าน `CharacterSaver` และส่ง `level` ให้ทุกคนเห็นเหมือนเดิม

- [ ] **Step 1: เทสต์ให้ล้มก่อน**
  - "ตัวละครเดิมได้ job เป็น null หลัง migration และเซฟค่าอื่นไม่เปลี่ยน"
  - "ค่า job ที่รุ่นนี้ไม่รู้จักเซฟกลับเหมือนเดิม" (`"ninja"` ยังเป็น `"ninja"`)
  - "เลือกนักเวทในเมือง: state เป็น mage, `bag.stats` เป็นค่านักเวทรวมของที่ใส่, ฐานข้อมูลเป็น mage ภายใน 1.5 วินาที, เลเวล ทอง ของเท่าเดิม"
  - "เลือกครั้งที่สอง ค่าผิดรูปแบบ (`null`, `{}`, `{job:"admin"}`) หรือเลือกในทุ่ง ไม่มีผล"
  - "`/reclass` กับคนออนไลน์ทำให้เลือกใหม่ได้ คนไม่ออนไลน์ตอบ `ไม่พบผู้เล่นออนไลน์ชื่อนี้` คนไม่ใช่ผู้ดูแลใช้ไม่ได้"
  - "`/giveexp nari 410` ให้เลเวล 1 เป็นเลเวล 3 พอดี: ตอบ `ให้ EXP 410 กับ nari แล้ว ตอนนี้เลเวล 3` ผู้รับได้ข้อความ `ผู้ดูแลให้ EXP 410` HP เต็มตามเลเวลใหม่ และฐานข้อมูลเป็นเลเวล 3 ภายใน 1.5 วินาที"
  - "`/giveexp` ใช้กับตัวเองได้ เลเวลเต็มตอบ `nari เลเวลเต็มแล้ว` จำนวน 0, -5, 1.5, abc, 100001 หรือไม่ใส่ ตอบรายการคำสั่งและ EXP ไม่เปลี่ยน คนไม่ใช่ผู้ดูแลใช้ไม่ได้"
  - "`/ban` ตัวเองยังทำไม่ได้"
- [ ] **Step 2:** รันไฟล์เหล่านั้น Expected: FAIL ตามพฤติกรรมที่ยังไม่มี
- [ ] **Step 3:** เขียน เพิ่ม `"job"` ในรายการที่ `settle()` สั่ง flush ทันที รับข้อความเฉพาะเมื่อ `character.job === null`, `map.id === "town"`, ไม่ `leaving` และไม่ตาย
- [ ] **Step 4:** `npm run typecheck` และ `npx vitest run` Expected: ผ่านทั้งหมด
- [ ] **Step 5:** commit `feat: save and choose a class`

### Task 3: การต่อสู้ระยะไกลบนเซิร์ฟเวอร์

**Files:**
- Create: `server/src/combat/Shots.ts`, `server/test/shots.test.ts`
- Modify: `server/src/combat/{FieldCombat,Fighter,Monster}.ts`, `server/src/rooms/{ZoneRoom,schema}.ts` (`MonsterState.slowed`)

**Interfaces:**
- Consumes: `SHOTS`, `RAIN`, `ICE`, `ATTACK`, `STILL_MS`, `stopsShot`
- Produces:
```ts
class Shots {
  fire(kind: ShotKind, owner: Fighter, angle: number): FxEvent;
  /** เดินกระสุนทีละช่วงไม่เกิน 4 หน่วย onHit คืนเป้าที่โดน */
  tick(monsters: Iterable<Monster>, present: ReadonlySet<string>, onHit: (owner: Fighter, monster: Monster, multiplier: number, area: boolean) => void): FxEvent[];
}
// Fighter.movedAt: number ตั้งใน step() เมื่อ dx, dy หรือ dash มีผล
// Monster.slow(until: number): void และ Monster.slowed(now: number): boolean
```
- `takeSwing` ของนักธนูและนักเวทคืน `undefined` จนกว่า `now - movedAt >= STILL_MS`
- `pierce`, `fireball`, ฝนธนู และน้ำแข็งเป็นดาเมจวงกว้าง ดูดเลือดได้ครึ่งเดียว
- ฝนธนูเล็งมอนสเตอร์ใกล้สุดในพัด 120 องศาด้านหน้า ภายใน `RAIN.reach` ไม่มีจึงใช้ `RAIN.ahead`

- [ ] **Step 1: เทสต์ให้ล้มก่อน** (ใช้ `arena`/`setup` แบบเดียวกับ `combat.test.ts` ย้ายไปไฟล์ช่วยร่วม)
  - "ธนูโดนตัวแรกตัวเดียว และใช้เวลาเดินทาง": ห่าง 100 หน่วย ยังไม่โดนใน tick แรก โดนภายใน 400 ms ตัวที่อยู่ข้างหลังไม่โดน มี `shot` และ `shotEnd` อย่างละหนึ่ง
  - "ยิงทะลุโดนทุกตัวในแนวครั้งเดียวต่อตัว"
  - "ลูกไฟระเบิดโดนทุกตัวในรัศมี 32 และระเบิดที่สุดระยะแม้ไม่โดนใคร"
  - "เดินอยู่ยิงธรรมดาไม่ออก หยุด 150 ms แล้วยิง ส่วนนักดาบเดินฟันได้เหมือนเดิม และสกิลใช้ตอนเดินได้"
  - "ฝนธนูลงที่มอนสเตอร์ด้านหน้า 5 ระลอก ไม่มีมอนสเตอร์ลงห่างไป 90"
  - "วงน้ำแข็งทำให้เดินได้ครึ่งเดียว 3 วินาที แล้วกลับเป็นปกติ โดนซ้ำนับเวลาใหม่ไม่ซ้อน"
  - "ต้นไม้หยุดธนู"
  - "โจมตีจากเขตปลอดภัยไม่มีดาเมจทุกอาชีพทุกท่า"
  - "เจ้าของกระสุนออกจากห้องหรือตายก่อนถึงเป้า กระสุนหาย ไม่มีดาเมจ ไม่มีรางวัล"
  - "ยิงหมาป่าแล้วฝูงเข้ามาช่วยเหมือนโดนดาบ"
- [ ] **Step 2:** `npx vitest run server/test/shots.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียน
- [ ] **Step 4:** `npm run typecheck` และ `npx vitest run` Expected: ผ่านทั้งหมด รวมเทสต์ต่อสู้เดิม
- [ ] **Step 5:** commit `feat: arrows, spells and slowing ice`

### Task 4: ภาพ

**Files:**
- Modify: `tools/art/build.py`, `client/public/art/credits.json`
- Create: `client/public/art/{archer,mage}/*.png`, `client/public/art/items/{shortbow,war-bow,longbow,great-bow,legend-bow,hook-staff,ember-staff,bone-staff,sun-staff,legend-staff}.png`

**Interfaces — Produces:** แผ่นตัวละครช่อง 64 พิกเซล แถวเดียวกับอัศวิน: 0-3 เดิน, 4-7 ยืน, 8-11 โจมตี, 12 ล้ม กว้าง 13 คอลัมน์ (ยิงธนู 13 ภาพ, แทงไม้เท้า 8 ภาพ) แยกชั้น `body`, `cloak-back`, `cloak-front` (สีเทา เกมย้อมสี) และแผ่นอาวุธ `weapon-{walk,attack}-{front,back}` ขนาดช่องตามต้นทาง (เดินถือธนู 128, ยิงธนู 64, เดินถือไม้เท้า 64, แทงไม้เท้า 192)

ชั้นภาพ:
- นักธนู: `body/bodies/male`, `legs/pants/male`, `feet/boots/fold/male`, `torso/clothes/longsleeve/longsleeve2/male`, `torso/armour/leather/male`, `arms/bracers/male`, `head/heads/human/male`, `quiver` ผ้าคลุม `cape/solid` กับ `hat/cloth/hood/adult` อาวุธ `weapon/ranged/bow/normal` และ `weapon/ranged/bow/arrow`
- นักเวท: `legs/skirts/plain/male`, `arms/hands/gloves/male`, `beards/beard/medium` แทนเกราะหนังและปลอกแขน อาวุธ `weapon/magic/gnarled`
- ไอคอน: `weapon/ranged/{shortbow1,shortbow2,longbow1,longbow2}`, `weapon/artefact/{urand_storm_bow,spwpn_staff_of_olgreb}`, `staff/{staff00,staff03,staff06,staff08}` จาก `releases/Nov-2015/item/` commit `a6ea1655`

- [ ] **Step 1:** เพิ่มใน `build.py` สคริปต์หยุดเองถ้าไฟล์ใดไม่มี OGA-BY 3.0 ถุงธนูไม่มีท่ายืน ใช้ภาพแรกของท่าเดิน
- [ ] **Step 2:** `PYTHONUTF8=1 python tools/art/build.py` Expected: สำเร็จ และ `git status` เห็นเฉพาะไฟล์ใหม่กับ `credits.json` ภาพเดิมไม่เปลี่ยน
- [ ] **Step 3:** `npx vitest run client/test/credits.test.ts` Expected: ผ่าน เปิดดูแผ่นภาพทั้งสองอาชีพด้วยตา
- [ ] **Step 4:** commit `feat: archer and mage art`

### Task 5: หน้าเกม

**Files:**
- Modify: `client/src/game/{Avatar,WorldScene,skills,prediction,autoAttack,Effects,Creature,walkCycle}.ts`
- Create: `client/src/game/ShotView.ts`, `client/src/game/jobArt.ts`
- Test: `client/test/{prediction,skills,autoAttack,walkCycle}.test.ts` ตามไฟล์ที่มี

**Interfaces:**
- Consumes: ทุกอย่างจาก Task 1, `Player.job`, `FxEvent` ใหม่
- Produces: `Predictor.job: Job`, `Skills.job: Job`, `AutoAttack.target(from, monsters, job, map)`, `ShotView.add(event, now)`, `ShotView.end(event)`, `ShotView.update(now)`

- [ ] **Step 1: เทสต์ให้ล้มก่อน**
  - "เดินล่วงหน้าและเซิร์ฟเวอร์ตรงกันเมื่อวาร์ปและกระโดดชิดกำแพง" ป้อนคำสั่งชุดเดียวกันให้ `Predictor` กับ `Fighter` แล้วตำแหน่งเท่ากัน
  - "กระโดดถอย: กดเดินไปทางนั้น ยืนอยู่ไปด้านหลัง ระหว่างยิงไปตรงข้ามเป้า" ส่วนวาร์ปและพุ่งชนไปทางเดินหรือทางหน้า
  - "ออโต้ของนักธนูเล็งได้ถึง 130 ข้ามตัวที่มีต้นไม้บัง และเลือกตัวใกล้สุดที่ยิงถึง ระยะของนักดาบเท่าเดิม"
  - "เลขช่องภาพยิง 13 ภาพและแทง 8 ภาพไม่เกินแถว"
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียน `ShotView` เดินภาพเองจาก `speed` และหายเมื่อได้ `shotEnd` หรือสุดระยะ ท่ายิงของตัวเองเล่นเมื่อหยุดเดินครบ `STILL_MS` เท่านั้น เอฟเฟกต์วาดด้วยโค้ด: ลูกธนู ลูกพลังสีม่วง ลูกไฟพร้อมวงระเบิด วงฝนธนู วงน้ำแข็ง มอนสเตอร์ที่ช้าย้อมฟ้า ถ้าผู้เล่นตั้งลดการเคลื่อนไหวไว้ให้ตัดวงกระพริบ
- [ ] **Step 4:** `npm run typecheck` และ `npx vitest run` Expected: ผ่านทั้งหมด ถ่ายภาพทั้งสองอาชีพตอนยิง ตอนใช้สกิลครบทุกท่า และตอนล้ม แล้วดูด้วยตา
- [ ] **Step 5:** commit `feat: play as archer and mage`

### Task 6: หน้าเลือกอาชีพและชื่ออาวุธ

**Files:**
- Create: `client/src/ui/jobWindow.ts`
- Modify: `client/src/main.ts`, `client/src/ui/{skillBar,statRows,statsWindow,itemText,itemView,bagWindow,shopWindow,toasts,hud}.ts`, `client/src/style.css`, `shared/src/items/items.ts`, `e2e/smoke.spec.ts`
- Test: `client/test/{itemView,statsWindow}.test.ts`, `shared/test/items.test.ts`

**Interfaces — Produces:** `itemName(item, job: Job = "sword")`, `itemIcon(item, job: Job = "sword")`

ชื่ออาวุธตามช่วงเลเวลเดียวกับดาบ: นักธนู `ธนูสั้น, ธนูศึก, ธนูยาว, ธนูใหญ่` ตำนาน `ธนูสายฟ้า`; นักเวท `ไม้เท้าตะขอ, ไม้เท้าเพลิง, ไม้เท้ากระดูก, ไม้เท้าตะวัน` ตำนาน `ไม้เท้าพงไพร`

พฤติกรรม: เปิดเองเมื่อ `job === ""` และอยู่ในเมือง ปุ่ม "ไว้ทีหลัง" ปิดได้ แล้วมีปุ่ม "เลือกอาชีพ" บนแถบบนจนกว่าจะเลือก อยู่ในทุ่งกดปุ่มนั้นแล้วบอก "กลับเมืองเพื่อเลือกอาชีพ" กด "เลือก" ครั้งแรกปุ่มเปลี่ยนเป็น "ยืนยันเป็นนักเวท" และนับครั้งที่สองหลัง 0.5 วินาที (กันดับเบิลคลิกแบบเดียวกับการขาย) จอแคบกว่า 800 เรียงการ์ดลงมาและเลื่อนได้ คลิกในหน้าต่างไม่ทำให้โจมตี

- [ ] **Step 1: เทสต์ให้ล้มก่อน**
  - ชื่อและไอคอนของอาวุธชิ้นเดียวกันในสามอาชีพ และไฟล์ไอคอนมีจริงครบทุกอาชีพ เกราะและเครื่องประดับไม่เปลี่ยน
  - หน้าค่าพลังแสดงชื่ออาชีพ
  - e2e "เลือกนักธนู ยิงสไลม์จากระยะไกลจนได้ EXP รีเฟรชแล้วยังเป็นนักธนู": เลือกผ่านปุ่มจริง ตรวจชื่อสกิลบนแถบเป็น "ยิงทะลุ"
  - เทสต์ห้องใน `fieldRoom.test.ts` "นักเวทเลเวล 3 วาร์ป": ส่ง `move` ที่มี `dash` หนึ่งก้าว ตำแหน่งเปลี่ยน 80 หน่วย มานาลด 18 ส่งซ้ำทันทีไม่วาร์ปอีก
  - e2e เดิมทุกข้อกด "ไว้ทีหลัง" ใน `enter()`
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียน
- [ ] **Step 4:** `npm run typecheck`, `npx vitest run`, `npx playwright test` Expected: ผ่านทั้งหมด
- [ ] **Step 5:** commit `feat: class picker and class weapons`

### Task 7: เอกสารและตรวจทั้งหมด

**Files:** Modify: แบบเกม (ตารางอาชีพ กติกาหยุดยิง เขตปลอดภัย), `README.md` (สกิลของสามอาชีพ, `/reclass`, `/giveexp`)

- [ ] **Step 1:** อัปเดตเอกสาร
- [ ] **Step 2:** `npm run typecheck`, `npm test`, `npm run e2e` Expected: ผ่านทั้งหมด
- [ ] **Step 3:** ภาพหน้าจอที่ 1280x720, 1920x1080 และ 800x600: หน้าเลือกอาชีพ นักธนูสู้หมาป่า นักเวทใช้ลูกไฟและวงน้ำแข็ง
- [ ] **Step 4:** commit `docs: describe the three classes`
- [ ] **Step 5:** ผู้ตรวจอิสระอ่านทั้ง branch แก้ข้อสำคัญ แล้วหยุดรอเจ้าของอนุมัติก่อน push
