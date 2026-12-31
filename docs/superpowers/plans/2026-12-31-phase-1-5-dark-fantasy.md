# ช่วงที่ 1.5 งานภาพ Dark Fantasy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เปลี่ยนเมือง ตัวละคร แสง และ UI ของเกมที่ออนไลน์อยู่ให้เป็น Dark Fantasy พร้อมระบบธีมที่เพิ่มเมืองใหม่ได้ด้วยข้อมูล

**Architecture:** `shared/` เก็บแผนที่ (พื้น สิ่งของ พื้นที่ชน จุดไฟ ประตู) โดยไม่รู้จักภาพ ฝั่ง client มีธีมที่จับคู่ชนิดของกับภาพ สี และบรรยากาศ แสงเป็น RenderTexture ความละเอียดต่ำที่คูณทับฉาก ภาพสร้างด้วยสคริปต์ Python จากแหล่งที่ระบุสัญญา แล้ว commit เฉพาะผลลัพธ์

**Tech Stack:** ของเดิมทั้งหมด (Phaser 4.3, Vite 8, Vitest 5, Playwright 1.66) และ Python + Pillow สำหรับสร้างไฟล์ภาพเท่านั้น ไม่เพิ่ม dependency ของเกม

**Spec:** `docs/superpowers/specs/2026-12-31-dark-fantasy-art-design.md`

## Global Constraints

- `TILE = 16`, `WALK_SPEED = 80`, `HITBOX` และกติกาเดินใน `shared/src/movement.ts` ไม่เปลี่ยน ภาพ LPC 32 พิกเซลวาดที่ scale 0.5
- zoom ของกล้องเป็นเลขคู่เท่านั้น เริ่มที่ 4 (ภาพ 2 เท่า)
- รหัสพื้นที่ในเซฟยังเป็น `town` ชื่อที่แสดงคือ `เมืองปราสาทหมอก` ไม่มี migration ในช่วงนี้
- สัญญาที่ใช้ได้: CC0, OGA-BY, CC-BY, CC-BY-SA เท่านั้น ภาพ CC-BY-SA อยู่คนละไฟล์กับสัญญาอื่น
- ภาพทั้งหมดที่โหลดครั้งแรกรวมไม่เกิน 3 MB
- ความต่างสีข้อความอย่างน้อย 4.5:1 ฟอนต์ไทยเดิม ข้อความเป็นไทย
- ชื่อเกม `เมืองพิกเซล` อยู่ที่เดียวใน `client/src/ui/gameName.ts`
- พฤติกรรมของล็อกอิน แชต ตั้งค่า และการต่อใหม่เหมือนเดิม
- ทำใน branch `dark-fantasy-art` ห้าม push จนกว่าเจ้าของจะเห็นภาพและอนุมัติ

## Review Focus

1. แท็บเก่าที่ค้างไว้ก่อนอัปเดตต่อกลับเข้าเซิร์ฟเวอร์ใหม่: ต้องโหลดหน้าใหม่หนึ่งครั้งแล้วเล่นต่อได้ ไม่เดินทะลุกำแพงหรือโหลดวน (Task 2)
2. ปรับความสว่างต่ำสุดแล้วยืนมุมมืดสุด: ยังเห็นตัวเอง พื้น และกำแพง (Task 5)
3. ผู้เล่นยืนหลังต้นไม้: ตัวเราต้องยังเห็น (Task 4)
4. ภาพโหลดไม่สำเร็จเพราะเน็ตหลุด: ต้องบอกผู้เล่นและลองใหม่ ไม่ค้างจอดำ (Task 4)
5. localStorage ใช้ไม่ได้หรือมีค่าเสีย: เกมเปิดได้และใช้ความสว่างค่ากลาง (Task 5)

## ผลตรวจก่อนเขียนแผน (2026-12-31)

- ทดลองแสงด้วย RenderTexture 480x270 ขยาย 4 เท่า โหมด MULTIPLY ใน Phaser 4.3 บนเครื่องเจ้าของ: 1920x1080, 20 ตัว, ไฟ 24 ดวง เฉลี่ย 16.6 ms ต่อภาพ โหมด Canvas ไม่ย้อมสีไฟ จึงใช้ฉากมืดคงที่
- แหล่งภาพที่ใช้:

| ใช้ทำ | แหล่ง | สัญญาที่เลือก |
|---|---|---|
| ตัว เกราะ ผ้าคลุม `cape/tattered` หมวก `barbuta/male`, `greathelm/male`, `sugarloaf/male`, `armet/adult` | ULPC Generator (อ่านผู้สร้างจาก `CREDITS.csv`) | OGA-BY 3.0 |
| หญ้า ดิน น้ำ ต้นสน หลังคาหินชนวน ถังไม้ | LPC Base Assets ส่วนของ Lanea Zimmerman | OGA-BY 3.0 |
| พื้นหิน คบเพลิง ผนังบ้าน | LPC Base Assets ส่วนของ Daniel Armstrong | CC-BY-SA 3.0 |
| ปราสาทและหอคอย | opengameart.org/content/lpc-castle-mega-pack (`castle-demo-dark.png`, `castle8dark.png`) | CC-BY-SA 3.0 |
| ป้ายหลุมศพ | opengameart.org/content/lpc-grave-markers-remix (ผู้สร้างใน `sources.md`) | CC-BY-SA 3.0 |
| น้ำพุ 3 ภาพ | opengameart.org/content/statues-fountains-collection (`fountain264x64.png`) | CC-BY-SA 3.0 |

ชื่อผู้สร้างของแต่ละชุดให้อ่านจากหน้าแหล่งและไฟล์เครดิตในชุดตอนทำ Task 1 ห้ามเดา

## โครงไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `tools/art/build.py`, `tools/art/sources.json` | ดาวน์โหลดลง `.art-cache/` (git ignore) ตัด ประกอบ และเขียนผลลัพธ์กับเครดิต |
| `client/public/art/{knight,mistkeep,mistkeep-sa}/*.png`, `credits.json` | ภาพที่เกมใช้และเครดิต (`-sa` คือ CC-BY-SA) |
| `shared/src/maps/{types,town}.ts` | ชนิดข้อมูลแผนที่ และเมือง 48x36 |
| `client/src/game/{appearance,walkCycle,Avatar}.ts` | รูปลักษณ์จากชื่อ จังหวะก้าว และตัวละครบนจอ |
| `client/src/game/themes/{types,mistkeep}.ts` | ธีม |
| `client/src/game/{terrain,MapView,camera}.ts` | เลือกภาพขอบพื้น วาดแผนที่ และคำนวณ zoom (แทน `tiles.ts`) |
| `client/src/game/{lighting,Atmosphere}.ts` | สูตรแสง และชั้นแสง หมอก สะเก็ดไฟ |
| `client/src/ui/{gameName,brightness,credits}.ts` | ชื่อเกม ค่าความสว่าง และหน้าเครดิต |

---

### Task 1: ไฟล์ภาพและเครดิต

**Files:** Create `tools/art/build.py`, `tools/art/sources.json`, `client/public/art/**`; Modify `.gitignore`; Test `client/test/credits.test.ts`

**Interfaces — Produces:**
- `client/public/art/credits.json`: `{ files: string[]; pack: string; authors: string[]; url: string; license: string; licenseUrl: string; changes: string }[]` โดย `files` เป็น path ใต้ `art/`
- `knight/{body,cape-back,cape-front,helmet-0..3}.png`: ช่อง 64x64, 9 คอลัมน์ x 8 แถว แถว 0-3 = เดิน ขึ้น/ซ้าย/ลง/ขวา, แถว 4-7 = ยืนทิศเดียวกัน (2 คอลัมน์แรก) ผ้าคลุมเป็นสีเทาเพื่อย้อมสีในเกม
- `mistkeep/{grass,dirt,water}.png` ผังเดิม 96x192, `pine.png` (ต้นสน 2 แบบรวมลำต้น ช่อง 96x128), `barrel.png`
- `mistkeep-sa/{floor,torch,castle,tower,house,graves,fountain}.png` พื้นหลังโปร่งใส `castle` กว้าง 14 ช่อง, `tower` กว้างไม่เกิน 4 ช่อง, `house` กว้าง 5 ช่อง

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
const ALLOWED = /^(CC0 1\.0|OGA-BY 3\.0|CC-BY [34]\.0|CC-BY-SA [34]\.0)$/;
it("ภาพทุกไฟล์มีเครดิต และเครดิตทุกไฟล์มีภาพจริง", () => expect(credited.sort()).toEqual(pngOnDisk.sort()));
it("สัญญาอยู่ในเกณฑ์ และมีผู้สร้างกับลิงก์ครบ", ...);   // ALLOWED, authors.length > 0, url และ licenseUrl เป็น https
it("CC-BY-SA อยู่เฉพาะโฟลเดอร์ -sa", ...);              // ยกเว้น login.png ที่มาจาก Task 6
it("ภาพรวมไม่เกิน 3 MB", ...);
```
- [ ] **Step 2:** `npx vitest run client/test/credits.test.ts` Expected: FAIL เพราะไม่มี `credits.json`
- [ ] **Step 3: เขียน `build.py`** ดาวน์โหลดแต่ละ URL ครั้งเดียว หยุดพร้อมชื่อไฟล์เมื่อโหลดไม่ได้หรือ `CREDITS.csv` ไม่มี OGA-BY สำหรับชิ้นนั้น ปราสาทตัดจากปราสาทสองหอคอยใน `castle-demo-dark.png` โดยใช้ mask ตามรูปทรงเพื่อเอาหญ้าสี (47,129,54) และกำแพงด้านหลังออก
- [ ] **Step 4:** `python tools/art/build.py` แล้วเปิดดูทุกภาพ Expected: ไม่มีขอบเขียว ท่าไม่สลับแถว
- [ ] **Step 5:** รันเทสต์ Step 2 Expected: PASS ลบเครดิต Kenney ใน Task 4 พร้อมไฟล์ โดยระหว่างนี้ใส่ Kenney (CC0 1.0) ใน `credits.json` ด้วย
- [ ] **Step 6: Commit** `feat: dark fantasy art with credits`

### Task 2: แผนที่แบบข้อมูล เมืองใหม่ และกันแท็บเวอร์ชันเก่า

**Files:** Create `shared/src/maps/types.ts`; Modify `shared/src/{movement,constants,index}.ts`, `shared/src/maps/town.ts`, `server/src/rooms/TownRoom.ts`, `server/test/gameServer.ts`, `client/src/main.ts`; Test `shared/test/{movement,town}.test.ts`, `server/test/townRoom.test.ts`

**Interfaces — Produces:**
```ts
type ObjectType = "castle" | "tower" | "house" | "pine" | "barrel" | "grave" | "fountain" | "torch";
interface MapObject { type: ObjectType; x: number; y: number }        // ช่องล่างซ้ายของพื้นที่ชน
const FOOTPRINT: Record<ObjectType, { w: number; h: number }>;       // หน่วยช่อง
interface GameMap { id; name; theme: string; width; height; tiles: string[]; objects: MapObject[];
  lights: { x: number; y: number; kind: "torch" | "window" }[];      // หน่วยระยะในเกม
  gates: { x: number; y: number; text: string }[]; solid: boolean[]; spawn }
function buildMap(def: Omit<GameMap, "width" | "height" | "tiles" | "solid"> & { rows: string[] }): GameMap;
const GAME_VERSION = 2;                                              // ส่งเป็น { v: GAME_VERSION } ตอน join
```
- พื้น: `.` หญ้า `,` ดิน `s` ลานหิน `~` น้ำ (เดินไม่ได้)
- `FOOTPRINT`: castle 14x10, tower 4x8, house 5x4, fountain 2x2, pine/barrel/grave/torch 1x1
- `buildMap` โยน error เมื่อแถวกว้างไม่เท่ากัน ของอยู่นอกแผนที่ หรือพื้นที่ชนทับกัน

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("เมืองขนาด 48x36 ชื่อเมืองปราสาทหมอก รหัส town", ...);
it("ขอบแผนที่เดินผ่านไม่ได้ทั้งหมด", ...);
it("จากจุดเกิดเดินถึงทุกช่องที่เดินได้", ...);            // flood fill 4 ทิศ: จำนวนที่ถึง === จำนวนที่ไม่ solid
it("ดินและน้ำกว้างอย่างน้อย 2 ช่องทั้งสองแกน", ...);     // ภาพขอบต้องการ
it("ทางขวาของจุดเกิดโล่งอย่างน้อย 3 ช่อง", ...);
it("มีปราสาท หอคอย น้ำพุ บ้าน 3 หลังขึ้นไป หลุมศพ 6 หลุมขึ้นไป และประตู 2 แห่ง", ...);
it("ช่องรอบประตูแต่ละแห่งเดินถึงได้ในระยะ 2 ช่อง", ...);
it("buildMap ปฏิเสธของที่ทับกันหรืออยู่นอกแผนที่", ...);
// server
it("ไคลเอนต์ที่ไม่ส่งเวอร์ชันหรือเวอร์ชันเก่า ถูกปฏิเสธด้วย 401 และที่นั่งเดิมไม่ถูกเตะ", ...);
```
- [ ] **Step 2:** รันสองไฟล์ Expected: FAIL
- [ ] **Step 3:** เขียน `buildMap` และเมือง: ปราสาทชิดเหนือ ลานหินกลางเว้นว่างอย่างน้อย 6x4 ช่องสำหรับแท่นตื่นพลังและร้าน หอคอยตะวันออก สุสานตะวันตก บึงตะวันตกเฉียงใต้ ประตูเมืองทิศใต้ ป่าสนรอบขอบ ข้อความประตู: `ประตูเมืองยังปิดอยู่ เสียงหอนดังมาจากทุ่งข้างนอก` และ `หอคอยยังถูกผนึก`
- [ ] **Step 4:** `onAuth` ตรวจ `v` หลังตรวจเซสชันและก่อนแตะที่นั่งเดิม ไคลเอนต์เก่าโหลดหน้าใหม่เองเมื่อได้ 401 อยู่แล้ว ตัวช่วยเทสต์ส่ง `v` ให้เสมอ
- [ ] **Step 5:** `npm test` และ `npm run typecheck` Expected: PASS (ภาพในเกมยังเพี้ยนจนจบ Task 4)
- [ ] **Step 6: Commit** `feat: data-driven maps and the castle town`

### Task 3: อัศวินเดิน 4 ทิศ

**Files:** Create `client/src/game/{appearance,walkCycle,Avatar}.ts`; Modify `client/src/game/TownScene.ts`; Test `client/test/{appearance,walkCycle}.test.ts`

**Interfaces — Produces:**
```ts
appearanceOf(name: string): { helmet: 0|1|2|3; cape: number }        // cape คือสีจาก CAPES 6 สี
walkFrame(facing: string, distance: number, walking: boolean, now: number): number   // เลขช่องในแผ่น 9 คอลัมน์
class Avatar { constructor(scene, player: PlayerView, mine: boolean); place(player, pos, now); destroy() }
loadKnight(scene: Phaser.Scene): void
```
- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
expect(appearanceOf("นักรบ")).toEqual(appearanceOf("นักรบ"));
// ชื่อ 500 ชื่อ ("p0".."p499") ได้ครบทั้ง 24 แบบ
expect(walkFrame("up", 0, true, 0)).toBe(1);        // คอลัมน์ 0 คือท่ายืนในแผ่นเดิน
expect(walkFrame("left", 4, true, 0)).toBe(9 + 2);
expect(walkFrame("down", 32, true, 0)).toBe(18 + 1); // ครบรอบ 8 ภาพทุก 32 หน่วย
expect(walkFrame("right", 0, false, 0)).toBe(63);    // แถว 7 ท่ายืน
expect(walkFrame("right", 0, false, 700)).toBe(64);  // หายใจสลับทุก 700 ms
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียนสองฟังก์ชัน แฮชใช้ FNV-1a บนชื่อ และ `Avatar` จากโค้ดเดิมใน `TownScene`: ชั้นล่างขึ้นบนคือ cape-back, body, cape-front, helmet scale 0.5 เท้าอยู่ที่ตำแหน่งผู้เล่น คงชื่อสีทองของตัวเรา ความจางเมื่อหลุด และความลึกตามแกน y
- [ ] **Step 4:** `npm test` และ typecheck Expected: PASS
- [ ] **Step 5: Commit** `feat: animated knights`

### Task 4: ธีมและฉากเมือง

**Files:** Create `client/src/game/themes/{types,mistkeep}.ts`, `client/src/game/{terrain,MapView,camera}.ts`; Modify `client/src/game/{TownScene,startGame}.ts`, `client/src/main.ts`; Delete `client/src/game/tiles.ts`, ภาพ Kenney และ `client/public/art/CREDITS.md`; Test `client/test/{terrain,themes,camera}.test.ts`

**Interfaces:**
- Consumes: `GameMap`, `FOOTPRINT` (Task 2), ภาพ (Task 1)
- Produces:
```ts
interface Theme { id: string; ground: Record<string, GroundArt>; objects: Record<ObjectType, ObjectArt>;
  light: { ambient: Rgb; torch: Rgb; window: Rgb }; fog: { color: number; alpha: number }; particles: "embers" | "none" }
interface ObjectArt { url: string; frames: number; variants: number; fps?: number; fades?: boolean }
themeOf(id: string): Theme                                            // โยน error เมื่อไม่รู้จัก
edgeFrame(same: (dx: number, dy: number) => boolean): number          // เลขช่องในแผ่น 3 คอลัมน์
cameraZoom(width: number, height: number, map: GameMap): number
class MapView { constructor(scene, map, theme); update(player: { x; y }): void }
```
ผังแผ่นพื้น: 6-14 คือขอบ 3x3, 15-17 คือเนื้อเต็ม และมุมใน 1, 2, 4, 5 เมื่อขาดเฉพาะมุม SE, SW, NE, NW

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
// edgeFrame: ขาดเหนือ+ตะวันตก → 6, ขาดเหนือ → 7, ขาดใต้+ตะวันออก → 14, ครบ → 15..17, ขาดเฉพาะมุม SE → 1
expect(cameraZoom(1280, 720, TOWN)).toBe(4);
expect(cameraZoom(3840, 2160, TOWN)).toBe(6);         // 3840 / 768 = 5 ปัดขึ้นเป็นเลขคู่
it("ธีมมีภาพครบทุกชนิดของและทุกชนิดพื้นที่แผนที่ใช้", ...);
it("แผนที่เล็กกับธีมทดสอบใช้ฟังก์ชันเดียวกันได้โดยไม่แก้โค้ด", ...);
it("themeOf โยน error เมื่อไม่รู้จักธีม", ...);
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียน `MapView`: อบพื้นทั้งหมดเป็น texture เดียว ของแต่ละชิ้นวางขอบล่างตรงกับพื้นที่ชนและใช้ขอบนั้นเป็นความลึก น้ำพุเล่น 3 ภาพ ของที่ `fades` และบังตัวเราลด alpha เป็น 0.4
- [ ] **Step 4:** ข้อความประตูโผล่เหนือประตูเมื่อตัวเราอยู่ใน 2.5 ช่อง
- [ ] **Step 5:** ภาพโหลดไม่สำเร็จ ให้ `startGame` reject ด้วยข้อความ `โหลดภาพไม่สำเร็จ กำลังลองใหม่...` ซึ่ง `main` แสดงและโหลดหน้าใหม่ใน 5 วินาทีอยู่แล้ว เพิ่มเทสต์ใน e2e: ตัดคำขอภาพหนึ่งไฟล์แล้วต้องเห็นข้อความนี้
- [ ] **Step 6:** ลบ `tiles.ts` กับ Kenney แล้วรัน `npm test`, typecheck, `npm run e2e` Expected: PASS ถ่ายภาพหน้าจอดูว่าไม่มีรอยต่อหรือของลอย
- [ ] **Step 7: Commit** `feat: themed castle town`

### Task 5: แสง หมอก และความสว่าง

**Files:** Create `client/src/game/{lighting,Atmosphere}.ts`, `client/src/ui/brightness.ts`; Modify `client/src/game/TownScene.ts`, `client/src/ui/settings.ts`, `client/src/main.ts`, `client/src/style.css`; Test `client/test/{lighting,brightness}.test.ts`, `e2e/smoke.spec.ts`

**Interfaces — Produces:**
```ts
ambientFor(target: Rgb, brightness: number): Rgb                      // brightness 0-100, 50 = target
flicker(now: number, seed: number): number                           // 0.92..1.08
loadBrightness(): number; saveBrightness(value: number): void        // key "brightness"
class Atmosphere { constructor(scene, map, theme, options: { still: boolean }); brightness: number; update(now, player) }
```
ค่าคงที่: ambient ของ mistkeep `[0.27, 0.31, 0.43]`, ต่ำสุดทุกธีมไม่น้อยกว่า `[0.18, 0.20, 0.27]`, สว่างสุด `[0.60, 0.64, 0.78]`, รัศมีคบเพลิง 90 หน่วย แสงรอบตัวเรา 65 หน่วย

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
expect(ambientFor(MIST, 50)).toEqual([0.27, 0.31, 0.43]);
expect(ambientFor([0, 0, 0], 0)).toEqual([0.18, 0.20, 0.27]);
expect(ambientFor(MIST, 100)).toEqual([0.60, 0.64, 0.78]);
// flicker อยู่ในช่วงตลอด 10 วินาที และสอง seed ไม่ตรงกัน
// loadBrightness: ไม่มีค่า, "abc", "-5", "500", หรือ localStorage โยน error → 50
```
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** เขียน `Atmosphere`: RenderTexture ขนาด 1/4 ของจอ วางตามกล้อง โหมด MULTIPLY อยู่เหนือฉากแต่ใต้ชื่อผู้เล่นและข้อความประตู วาดเฉพาะไฟที่อยู่ในจอ หมอกเป็น tile sprite ใต้ชื่อ สะเก็ดไฟใช้ particle ของ Phaser
- [ ] **Step 4:** `still` เป็นจริงเมื่อ `prefers-reduced-motion: reduce` คือไม่วูบ หมอกไม่ลอย ไม่มีสะเก็ดไฟ เมื่อ renderer เป็น Canvas ใช้แผ่นสีมืดคงที่แทนทั้งชั้น
- [ ] **Step 5:** แถบ `ความสว่าง` ในหน้าตั้งค่า (`input type=range` 0-100) เห็นผลทันที พื้นหลังหน้าตั้งค่าโปร่งพอเห็นเกม เพิ่ม e2e: ปรับเป็น 80 รีเฟรช แล้วยังเป็น 80
- [ ] **Step 6:** `npm test`, typecheck, `npm run e2e` Expected: PASS ถ่ายภาพมุมมืดสุดที่ความสว่าง 0
- [ ] **Step 7: Commit** `feat: torchlight, fog and brightness setting`

### Task 6: หน้าล็อกอิน UI และเครดิต

**Files:** Create `client/src/ui/{gameName,credits}.ts`, `client/public/art/login.png`; Modify `client/src/style.css`, `client/src/ui/{authScreen,settings}.ts`, `client/index.html`, `client/public/art/credits.json`, `tools/art/build.py`; Test `client/test/contrast.test.ts`, `e2e/smoke.spec.ts`

**Interfaces — Produces:** `GAME_NAME: string`, `openCredits(root: HTMLElement): Promise<void>`

- [ ] **Step 1: เขียนเทสต์ที่ล้ม:** `contrast.test.ts` อ่านตัวแปรสีจาก `style.css` แล้วคู่ `--ink`/`--panel`, `--dim`/`--panel`, `--gold`/`--panel`, `--bad`/`--panel` และตัวหนังสือปุ่มหลัก/`--gold` ต้อง ≥ 4.5 และ `--panel` ต้องมี luminance < 0.02 ส่วน e2e เปิด `เครดิตภาพ` จากหน้าล็อกอินโดยไม่ล็อกอิน เห็น `Lanea Zimmerman` และ `CC-BY-SA 3.0` กด Escape แล้วกลับหน้าเดิม
- [ ] **Step 2:** รัน Expected: FAIL
- [ ] **Step 3:** ชุดสี: พื้น `#0e0d12`, ขอบทองหม่น `#6e5634`, ทองเก่า `#d6b26e`, ข้อความ `#e2d8c3` ใช้กับทุกหน้าจอ
- [ ] **Step 4:** ถ่ายฉากปราสาทจากเกมเป็น `login.png` ให้หน้าล็อกอินใช้เป็นพื้นหลัง แสงคบเพลิงเป็น CSS animation ที่หยุดเมื่อ reduced motion เพิ่มเครดิตเป็น CC-BY-SA 3.0 พร้อมผู้สร้างทุกชุดที่อยู่ในภาพ
- [ ] **Step 5:** หน้าเครดิตสร้างจาก `credits.json` ด้วยข้อความล้วน เปิดได้จากล็อกอินและตั้งค่า ถ้าโหลดไม่ได้แสดง `โหลดเครดิตไม่สำเร็จ ลองใหม่อีกครั้ง`
- [ ] **Step 6:** `npm test`, typecheck, `npm run e2e` Expected: PASS
- [ ] **Step 7: Commit** `feat: dark fantasy UI and credits`

### Task 7: วัดความลื่นและเตรียมให้เจ้าของดู

**Files:** Modify `client/src/main.ts`, `README.md`

- [ ] **Step 1:** เฉพาะ `import.meta.env.DEV` และ URL มี `?crowd=20`: เพิ่มตัวละครเดินวน 20 ตัว และแสดงเวลาเฉลี่ยต่อภาพ โค้ดนี้ต้องไม่อยู่ใน `client/dist` (ตรวจด้วย grep คำว่า `crowd`)
- [ ] **Step 2:** วัดบนเครื่องเจ้าของที่ 1920x1080 เป็นเวลา 10 วินาที Expected: เฉลี่ย ≤ 16.7 ms ถ้าเกิน ลดความละเอียดชั้นแสงก่อน
- [ ] **Step 3:** แก้ `README.md`: เครดิตภาพ, คำว่า repo ส่วนตัว, วิธีสร้างภาพใหม่ด้วย `build.py` และชื่อช่วงปัจจุบัน
- [ ] **Step 4:** ถ่ายภาพล็อกอิน ลานกลาง มุมมืดสุดที่ความสว่าง 0 และผู้เล่นหลายคน พร้อมคลิปท่าเดิน 4 ทิศ เก็บใน `.superpowers/shots/`
- [ ] **Step 5: Commit** `chore: performance check and docs`

## เกณฑ์จบช่วงที่ 1.5

- [ ] `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` ผ่านทั้งหมด
- [ ] เปิดหน้าเดียวกับเกมจริงด้วยแท็บจากโค้ดของ `main` แล้วเปลี่ยนเซิร์ฟเวอร์เป็น branch นี้: แท็บเก่าโหลดใหม่เองหนึ่งครั้งและเข้าเล่นได้
- [ ] ผู้ตรวจใหม่หนึ่งคนอ่านทั้ง branch แล้วแก้ข้อสำคัญ
- [ ] ส่งภาพและคลิปให้เจ้าของดู **แล้วหยุดรออนุมัติก่อน merge หรือ push** เพราะ push ขึ้น `main` คืออัปเดตเกมจริง
