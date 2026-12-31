# ช่วงที่ 3A ของ ทอง และร้านค้า Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ฆ่ามอนสเตอร์แล้วได้ทองและของสุ่มค่าพลัง ใส่แล้วเก่งขึ้นจริง ดื่มยาได้ ซื้อขายกับพ่อค้าในเมืองได้ โดยของไม่หายและไม่เกิดซ้ำ

**Architecture:** กติกาของ (สุ่ม ราคา รวมค่าพลัง) เป็นฟังก์ชันล้วนใน `shared/` เซิร์ฟเวอร์ถือกระเป๋าใน `Bag` ของผู้เล่นแต่ละคน และส่งให้เจ้าของคนเดียวผ่านข้อความ `bag` ไม่อยู่ใน state ที่ทุกคนเห็น ของ ทอง ยา เลเวล และตำแหน่งเซฟในคำสั่ง SQL เดียวผ่าน `CharacterSaver` จึงไม่มีทางได้ของแต่ทองไม่ลด

**Tech Stack:** ของเดิมทั้งหมด ไม่เพิ่ม dependency

**Spec:** `docs/superpowers/specs/2026-12-30-web-mmorpg-design.md` (หัวข้อค่าพลัง ความก้าวหน้า เล่นร่วมกัน ตาย เซฟ) และ `docs/superpowers/specs/2026-12-31-dark-fantasy-art-design.md` (หัวข้อ 5)

## ให้เจ้าของดูก่อนอนุมัติ

![ไอคอนของจริงที่จะใช้](images/phase-3a-icons.png)

ไอคอนจาก Dungeon Crawl Stone Soup (CC0 1.0) ชุดเดียวกันมีรายชื่อไฟล์ที่สัญญาไม่ชัด ตรวจแล้วทั้ง 18 ไฟล์ไม่อยู่ในนั้น

**เล่นแล้วจะเจออะไร:** ฆ่ามอนสเตอร์แล้วทองเข้าทุกตัว บางตัวดรอปของพร้อมป้ายสีตามความหายาก กด I เปิดกระเป๋า เห็นลูกศรเขียว/แดงเทียบกับชิ้นที่ใส่อยู่ กดใส่แล้วค่าพลังเปลี่ยนทันที เลือดน้อยกด Q ดื่มยา กลับเมืองไปหาพ่อค้าที่ลานฝั่งตะวันออก กด E ซื้อยา ซื้อของพื้นฐาน และขายของ

```
+- กระเป๋า ---------------- ทอง 340 -+   +- ร้านพ่อค้า ------------ ทอง 340 -+
| [ดาบ] [เกราะ] [แหวน]   ใส่อยู่     |   | ยา 30 ทอง        [ซื้อ 1] [ซื้อ 5] |
| [][][][][][][][]                   |   | ดาบ Lv.4 400 ทอง          [ซื้อ]  |
| [][][][][][][][]        12/24      |   | เกราะ Lv.4 400 ทอง        [ซื้อ]  |
| ดาบยาว Lv.5 (หายาก)                |   | แหวน Lv.4 400 ทอง         [ซื้อ]  |
| พลังโจมตี 10  ▲ +3                 |   |                                   |
| คริติคอล 5%   ▲ +5%       [ใส่]    |   | กดของในกระเป๋าเพื่อขาย            |
+------------------------------------+   | [ขายของธรรมดาทั้งหมด +120]        |
                                         +-----------------------------------+
```

**สิ่งที่ผมเลือกให้ (แก้ได้):**
1. **ของเข้ากระเป๋าเอง** ไม่ต้องกด E เก็บตามแบบเดิม เพราะเปิดออโต้แล้วต้องคอยกดเก็บจะเมื่อย
2. **กระเป๋าเต็ม ของไม่หายเปล่า** ชิ้นใหม่ขายเป็นทองให้เลย แต่ถ้าชิ้นใหม่เป็นหายากหรือตำนาน จะขายชิ้นธรรมดา/ดีที่ถูกที่สุดในกระเป๋าแทน
3. **ร้านขายของธรรมดาด้วย** ไม่ใช่แค่ยา กันคนดวงไม่ดีติดที่ก็อบลิน
4. **เลเวลช้าลงตั้งแต่เลเวล 4** EXP ที่ต้องใช้เพิ่ม 1.9 เท่า เหตุผลอยู่ในหัวข้อความเร็วเลเวล เลเวลที่มีอยู่แล้วไม่ลด
5. **ยาแจกฟรี 3 ขวด** ทุกตัวละคร ดื่มฟื้น HP 40% คูลดาวน์ 8 วินาที พกได้ 20 ขวด ออโต้ไม่ดื่มให้
6. **ไม่จำกัดเลเวลที่ใส่ของได้** เพราะตื่นพลังแล้วเลเวลกลับเป็น 1 แต่ของต้องยังใช้ได้
7. **ตายเสียทอง 5%** ตามแบบเดิม ของและ EXP ไม่หาย
8. **ฟื้นฟู HP ตลอดเวลา แม้กำลังสู้** [เจ้าของขอ] และมีสถานะ "แผลฉกรรจ์" ที่ลดการฟื้น ตัวเลขอยู่ในหัวข้อฟื้นฟูและแผลฉกรรจ์

**ยังไม่อยู่ในช่วงนี้:** นักธนูและนักเวท (3B), ค่าความเร็วเดินบนของ (ต้องแก้การเดินล่วงหน้า), ของที่เห็นบนตัวละคร, แลกของระหว่างผู้เล่น, ตื่นพลัง

## ความเร็วเลเวล

ผมจำลองผู้เล่นอัตโนมัติคนเดียวบนระบบต่อสู้จริง แบบละ 2 รอบ ตัวจำลองไม่พักและไม่หลงทาง คนจริงจะช้ากว่านี้ ตัวเลขจึงเป็นการประมาณ

| | EXP ตอนนี้ | EXP ใหม่ (คำนวณจากผลเดิม) |
|---|---|---|
| ใส่ของกลางๆ | ถึงเลเวล 10 ใน 59 และ 82 นาที | ราว 1.8-2.6 ชั่วโมง |
| ไม่มีของเลย | ไม่ถึงใน 5 ชั่วโมง ตาย 16-29 ครั้ง ติดตั้งแต่เจอก็อบลินที่เลเวล 7 | ยังติด จึงต้องมีของพื้นฐานในร้าน |

แบบเดิมตั้งเป้าเลเวล 10 ไว้ 2-3 ชั่วโมง

## ฟื้นฟูและแผลฉกรรจ์

- **ฟื้นฟู (`hpRegen`)** เป็นสัดส่วนของ HP สูงสุดต่อวินาที ทำงานตลอดเวลาที่ยังไม่ตาย ผู้เล่นเริ่มที่ 0.5% เช่น เลเวล 7 (HP 240) ฟื้น 1.2 ต่อวินาที เทียบกับก็อบลินเลเวล 7 หนึ่งตัวที่ทำดาเมจราว 11 ต่อวินาที
- ของสุ่มติดฟื้นฟูได้ชิ้นละ 0.2-0.5% ไม่มีเพดาน ตามกติกาค่าพิเศษเดิม
- การพัก (4% ต่อวินาที หลังไม่ได้สู้ 5 วินาที) ยังอยู่ และบวกกับฟื้นฟู
- **แผลฉกรรจ์** ลดการฟื้น HP ทุกทาง 40% นาน 3 วินาที: ฟื้นฟู การพัก ดูดเลือด และยา โดนซ้ำเริ่มนับเวลาใหม่ ไม่ซ้อนกัน โดนตอนหลบได้ไม่ติด การฟื้นเต็มตอนอัปเลเวลและเกิดใหม่ไม่ลด
- ช่วงนี้ก็อบลินตีโดนแล้วติดแผลฉกรรจ์ ฝั่งผู้เล่นยังไม่มีสกิลที่ทำให้ติด เพราะตอนนี้ไม่มีมอนสเตอร์ที่ฟื้นเลือดระหว่างสู้ จะให้ "ฟันกว้าง" ทำได้ในช่วงที่มีบอสดูดเลือด

## Global Constraints

- `GAME_VERSION = 5` แท็บเก่าจะโหลดหน้าใหม่เอง
- เพิ่มเฉพาะ migration `id: 3` ต่อท้าย ห้ามแก้ `id: 1` และ `id: 2` ทุกคอลัมน์มีค่าเริ่มต้น โค้ดเก่าจึงยังทำงานหลัง Rollback
- ของและทองเปลี่ยนผ่าน `CharacterSaver` เท่านั้น ห้ามเขียนตาราง `characters` ตรงๆ
- เซิร์ฟเวอร์สุ่มของ คิดราคา และตรวจระยะร้านเอง ไคลเอนต์ส่งแค่รหัสของกับปุ่มที่กด ราคาที่ไคลเอนต์ส่งมาไม่มีผล
- ฟังก์ชันที่สุ่มรับ `random: () => number` เป็นพารามิเตอร์
- ห้าม log โทเคน รหัสผ่าน หรือ error ของ Colyseus ทั้งก้อน
- ข้อความที่ผู้เล่นเห็นเป็นไทย ความต่างสีอย่างน้อย 4.5:1 และความหายากต้องมีคำกำกับ ไม่ใช้สีอย่างเดียว
- ภาพใหม่ต้องเพิ่มเครดิตพร้อมกัน ใส่ชื่อผู้สร้างได้ แต่ห้ามใส่อีเมล
- ทำใน branch `phase-3a-items` ห้าม push ขึ้น `main` จนกว่าเจ้าของอนุมัติ

## Review Focus

1. กดซื้อหรือขายรัวๆ หรือส่งรหัสของชิ้นเดิมซ้ำ: ได้ผลครั้งเดียว ทองไม่ติดลบ (Task 3, 5)
2. ข้ามประตูหรือตายทันทีหลังได้ของ รวมถึงตอน deploy ที่เซิร์ฟเวอร์สองตัวซ้อนกัน: ของต้องอยู่ครบ (Task 1)
3. เซฟมีของชนิดที่โค้ดรุ่นนี้ไม่รู้จักหลัง Rollback: เข้าเกมได้ และของชิ้นนั้นต้องไม่ถูกลบ (Task 1)
4. ติดแผลฉกรรจ์แล้วใช้ยาหรือดูดเลือด: ต้องลดทุกทาง ไม่มีทางไหนหลุด (Task 3) และถอดเกราะแล้วใส่ใหม่ซ้ำๆ: ต้องไม่ฟื้น HP ฟรี และ HP ไม่เกินค่าสูงสุดใหม่ (Task 3)
5. ฆ่าตัวเดียวกันหลายคน: ทุกคนที่ผ่านเกณฑ์ได้ของตัวเอง และไม่เห็นกระเป๋าคนอื่น (Task 4, 5)

## ตัวเลข (อยู่ที่เดียวใน `shared/src/items/`)

L = เลเวลของของ เท่ากับเลเวลมอนสเตอร์ที่ดรอป

| ช่อง | ค่าหลักก่อนคูณ | ไอคอนตามเลเวล |
|---|---|---|
| อาวุธ `weapon` | ATK `3 + L` | 1-2 มีดสั้น, 3-4 ดาบโค้ง, 5-6 ดาบยาว, 7+ ดาบใหญ่ |
| เกราะ `armor` | HP `10 + 6L`, DEF `2 + 0.8L` | 1-2 หนัง, 3-4 ห่วง, 5-6 เกล็ด, 7+ แผ่นเหล็ก |
| เครื่องประดับ `trinket` | สุ่มอย่างใดอย่างหนึ่ง: ATK `1 + 0.5L` หรือ HP `8 + 4L` | ATK แหวนทับทิม, HP สร้อยฟ้า |

ค่าหลัก = ค่าในตาราง x ตัวคูณความหายาก x สุ่ม 0.9-1.1 แล้วปัดเป็นจำนวนเต็ม อย่างน้อย 1 อาวุธ เกราะ และเครื่องประดับตำนานใช้ดาบเสี้ยวด้ามทอง เกราะทอง และสร้อยหน้าทอง ของมีไอคอนจริง 16 จาก 18 แบบในภาพ อีก 2 แบบ (แหวนชมพู สร้อยแดง) เก็บไว้ใช้ภายหลัง

| ความหายาก | โอกาส | ตัวคูณ | จำนวนค่าพิเศษ | ราคาขาย | สี |
|---|---|---|---|---|---|
| ธรรมดา `common` | 70% | 1 | 0 | 8L | เทาอ่อน |
| ดี `good` | 22% | 1.1 | 1 | 20L | เขียว |
| หายาก `rare` | 7% | 1.25 | 2 | 60L | ฟ้า |
| ตำนาน `legendary` | 1% | 1.5 | 3 | 200L | ทอง |

ค่าพิเศษไม่ซ้ำกันในชิ้นเดียว: คริติคอล 3-6%, ดาเมจคริติคอล 10-20%, หลบหลีก 1-3%, ดูดเลือด 2-5%, เจาะเกราะ 4-8%, ความเร็วโจมตี 4-10%, เร่งสกิล 4-10% (ทีละ 1%), ฟื้นฟู 0.2-0.5% ของ HP สูงสุดต่อวินาที (ทีละ 0.1%)

- ดรอป 12% ต่อตัว ช่องละเท่าๆ กัน ทองต่อตัวเท่ากับเลเวลมอนสเตอร์ ผู้ที่ทำดาเมจถึง `REWARD_SHARE` สุ่มแยกกัน ที่ 14 ตัวต่อนาทีได้ของราว 1.7 ชิ้นต่อนาที
- ร้าน: ยา 30 ทอง ของธรรมดาทั้ง 3 ช่อง ราคา `100L` เลเวล 1, 4 หรือ 7 ตามขั้นสูงสุดที่ไม่เกินเลเวลผู้เล่น ค่าของในร้านคงที่ (สุ่ม = 1.0 เครื่องประดับเป็น ATK)
- `XP_TO_NEXT = [60, 350, 800, 3800, 5900, 8300, 11200, 14700, 17400]` (ปรับใน Task 7 จาก 2700-12400 เพราะเมื่อมีของและฟื้นฟูจริง ตัวจำลองฆ่าได้ราว 20 ตัวต่อนาที ไม่ใช่ 13)

## โครงไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `shared/src/items/items.ts` | ชนิดข้อมูล ตารางตัวเลข ชื่อ ราคา และรวมค่าพลัง |
| `shared/src/items/roll.ts` | สุ่มของที่ดรอป และสร้างของในร้าน |
| `server/src/characters/Bag.ts` | กระเป๋าของผู้เล่นหนึ่งคน: รับ ใส่ ถอด ซื้อ ขาย ดื่ม ไม่รู้จักเครือข่าย |
| `server/src/characters/items.ts` | แปลงของจากฐานข้อมูล และเก็บชิ้นที่ไม่รู้จักไว้ |
| `client/src/ui/{bagWindow,shopWindow,itemView,toasts}.ts` | หน้าต่างกระเป๋า ร้าน การแสดงของหนึ่งชิ้นพร้อมเทียบ และป้ายได้ของ |
| `client/public/art/items/` | ไอคอน 16 แบบ: อาวุธ 4 + เกราะ 4 + เครื่องประดับ 2 + ตำนาน 3 + ยา + ทอง 2 |
| `tools/balance/pace.ts` | จำลองความเร็วเลเวล รันเอง ไม่อยู่ใน `npm test` |

---

### Task 1: เซฟของ ทอง และยา โดยไม่หายตอนย้ายพื้นที่

**Files:** Modify `server/src/db/migrations.ts`, `server/src/characters/repo.ts`, `server/src/rooms/ZoneRoom.ts`; Create `shared/src/items/items.ts` (เฉพาะชนิดข้อมูล), `server/src/characters/items.ts`; Test `server/test/{db,saver,travel}.test.ts`

**Interfaces — Produces:**
```ts
type ItemSlot = "weapon" | "armor" | "trinket";
type Rarity = "common" | "good" | "rare" | "legendary";
/** on = ใส่อยู่ แต่ละช่องใส่ได้หนึ่งชิ้น */
interface Item { id: string; slot: ItemSlot; level: number; rarity: Rarity; stats: Partial<Stats>; on: boolean }
// CharacterData เพิ่ม: gold: number; potions: number; items: readonly Item[]; unknownItems: readonly unknown[]
function parseItems(raw: unknown): { items: Item[]; unknownItems: unknown[] };
```
- Migration 3: `alter table characters add column gold integer not null default 0, add column potions integer not null default 3, add column items jsonb not null default '[]'`
- ใช้คอลัมน์ `jsonb` แทนตาราง `items` ในแบบเดิม เพราะยังไม่มีการแลกของ และแถวเดียวทำให้ของกับทองเซฟพร้อมกันภายใต้ `save_token` เสมอ แก้ข้อความในแบบเกมใน Task 7
- `save` เขียน `items = $n::text::jsonb` ด้วย `JSON.stringify([...items, ...unknownItems])` เพราะ `pg` แปลงอาร์เรย์ JavaScript เป็นอาร์เรย์ของ PostgreSQL ไม่ใช่ JSON
- `items` เป็นอาร์เรย์ที่ไม่แก้ในที่ เปลี่ยนแล้วสร้างใหม่ `settle` จึงเทียบด้วย `!==` ได้เหมือนเดิม และ flush ทันทีเมื่อ `items` หรือ `potions` เปลี่ยน ส่วนทองอย่างเดียวรอรอบ 30 วินาที
- `travel`: ตั้ง `seat.leaving = true` (หยุดรับ move/aim/skill/ซื้อขาย และมอนสเตอร์ไม่ตี), `saver.update`, รอ `saver.flush` ไม่เกิน 3 วินาที แล้วจึง `kickAccount(TRAVEL)` ถ้าเซฟไม่สำเร็จก็ไปต่อ เพราะข้อมูลค้างอยู่ใน process เดิม

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("ฐานข้อมูลจากช่วงที่ 2 อัปเกรดแล้วเลเวลเดิมอยู่ ทอง 0 ยา 3 กระเป๋าว่าง", ...);        // รัน migration 1-2, ใส่ตัวละครเลเวล 7, migrate
it("คำสั่งเซฟของโค้ดรุ่นก่อนยังทำงานและไม่แตะของกับทอง", ...);
it("ของ ทอง และยาเซฟแล้วโหลดกลับมาเหมือนเดิมทุกค่า", ...);                          // toEqual ทั้ง CharacterData
it("ของที่รุ่นนี้ไม่รู้จักไม่ทำให้เข้าเกมไม่ได้ และยังอยู่หลังเซฟ", ...);                 // items = [ของดี, { slot: "pet" }] → items ยาว 1, เซฟแล้ว DB ยังมี 2
it("ข้ามประตู: เซฟถึงฐานข้อมูลก่อนส่ง closing", ...);                              // repo.save หน่วง 200 ms → ตอนได้ closing แถวใน DB เป็นพื้นที่ใหม่แล้ว
it("ฐานข้อมูลค้าง: ข้ามประตูได้ภายใน 4 วินาที และของยังอยู่หลังเข้าใหม่", ...);
it("กด E รัวระหว่างรอเซฟ ข้ามครั้งเดียว", ...);
```
- [ ] **Step 2:** `npx vitest run server/test/db.test.ts server/test/saver.test.ts server/test/travel.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ดตาม Interfaces ข้างบน
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: save items, gold and potions with the character`

### Task 2: กติกาของ

**Files:** Modify `shared/src/items/items.ts`, `shared/src/combat/{leveling,stats}.ts`, `shared/src/index.ts`; Create `shared/src/items/roll.ts`; Test `shared/test/{items,leveling}.test.ts`

**Interfaces — Consumes:** `Item` จาก Task 1 **Produces:**
```ts
const RARITIES: Record<Rarity, { name: string; chance: number; multiplier: number; bonuses: number; sell: number; color: string }>;
const BAG_SIZE = 24; const MAX_POTIONS = 20; const DROP_CHANCE = 0.12;
const POTION = { price: 30, heal: 0.4, cooldownMs: 8000 }; const DEATH_GOLD_LOSS = 0.05;
function rollDrop(monsterLevel: number, random: () => number, newId: () => string): Item | undefined;  // undefined = ไม่ดรอป
function rollItem(level: number, random: () => number, newId: () => string): Item;
function shopStock(playerLevel: number): Omit<Item, "id" | "on">[];   // 3 ชิ้น weapon, armor, trinket
const buyPrice: (level: number) => number; const sellPrice: (item: Item) => number;
// Stats เพิ่ม hpRegen: number (BASE_STATS = 0, playerStats = 0.005)
const WOUND = { ms: 3000, healing: 0.6 };             // stats.ts ตัวคูณการฟื้นขณะติดแผลฉกรรจ์
function withItems(base: Stats, items: readonly Item[]): Stats;       // บวกเฉพาะชิ้นที่ on
function itemName(item: Pick<Item, "slot" | "level" | "rarity" | "stats">): string;
function itemIcon(item: Pick<Item, "slot" | "level" | "rarity" | "stats">): string;   // ชื่อไฟล์ไม่มีนามสกุล
```
- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("สุ่ม 20,000 ชิ้นได้ความหายากใกล้ 70/22/7/1", ...);            // ตัวสุ่มมี seed, คลาดไม่เกิน 1 จุดเปอร์เซ็นต์
it("จำนวนค่าพิเศษเป็น 0/1/2/3 ตามความหายาก ไม่ซ้ำ และอยู่ในช่วงของตาราง", ...);
it("ค่าหลักอยู่ในช่วง 0.9-1.1 ของสูตรทุกเลเวล 1-10 และเป็นจำนวนเต็มอย่างน้อย 1", ...);
it("ดรอปราว 12%", ...);
it("รวมค่าพลังเฉพาะชิ้นที่ใส่ และไม่แก้ค่าตั้งต้น", ...);
it("ร้านขายเลเวล 1 ให้ผู้เล่นเลเวล 1-3, 4 ให้ 4-6, 7 ให้ 7-10 ราคา 100, 400, 700", ...);
it("ซื้อแล้วขายคืนขาดทุนเสมอทุกเลเวล", ...);
it("EXP รวมถึงเลเวล 10 เท่ากับ 62,510", ...);
```
- [ ] **Step 2:** `npx vitest run shared` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ดตามตารางตัวเลข
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: item rolls, prices and level pace`

### Task 3: กระเป๋าฝั่งเซิร์ฟเวอร์

**Files:** Create `server/src/characters/Bag.ts`; Modify `server/src/combat/{Fighter,FieldCombat}.ts`, `shared/src/combat/monsters.ts`; Test `server/test/{bag,combat,skills}.test.ts`

**Interfaces — Consumes:** ทั้งหมดจาก Task 2 **Produces:**
```ts
class Bag {
  constructor(init: { gold: number; potions: number; items: readonly Item[] }, newId: () => string);
  readonly gold: number; readonly potions: number; readonly items: readonly Item[];
  /** sold = ชิ้นที่ถูกขายแทนเพราะกระเป๋าเต็ม */
  add(item: Item): { sold?: Item };
  earn(gold: number): void;
  loseOnDeath(): number;                               // ทองที่เสีย ปัดลง
  equip(id: string): boolean; unequip(id: string): boolean;   // false = ทำไม่ได้ ไม่มีอะไรเปลี่ยน
  sell(id: string): boolean; sellCommon(): number;     // ไม่ขายชิ้นที่ใส่อยู่
  buyItem(slot: ItemSlot, playerLevel: number): boolean; buyPotions(count: 1 | 5): boolean;
  takePotion(): boolean;
}
// Fighter: constructor รับ bag, refreshStats(): void, drinkPotion(now: number): boolean,
//   wound(now: number): void, wounded: boolean, heal(amount: number, now: number): void
// MonsterDef เพิ่ม wounds?: true (ก็อบลิน)
```
- 24 ช่องไม่นับชิ้นที่ใส่ ใส่ชิ้นใหม่แทนชิ้นเก่าในช่องเดียวกันเป็นการสลับ จึงทำได้แม้กระเป๋าเต็ม ส่วนถอดตอนกระเป๋าเต็มทำไม่ได้ ซื้อตอนเต็มหรือยาเกิน 20 ทำไม่ได้
- `refreshStats` ใช้ `withItems(playerStats(level), bag.items)` แล้ว `hp = min(hp, stats.hp)`, `mana = min(mana, stats.mana)` `gainXp` ใช้ทางเดียวกัน
- ดูดเลือด: `FieldCombat.hit` เรียก `lifestealHeal` ด้วย HP ที่มอนสเตอร์เสียจริง `area = true` สำหรับฟันกว้างและพุ่งชน `Fighter` จำยอดที่ฟื้นใน 1 วินาทีล่าสุด
- ฟื้นฟู การพัก ดูดเลือด และยา เรียก `heal` ทางเดียว ซึ่งคูณ `WOUND.healing` เมื่อติดแผลฉกรรจ์และไม่เกิน HP สูงสุด เพดานดูดเลือด 25% ต่อวินาทีคิดก่อนหักแผลฉกรรจ์ `FieldCombat.strike` เรียก `wound` เมื่อโดนจริงเท่านั้น
- ดื่มยาไม่ได้เมื่อตาย HP เต็ม ไม่มียา หรือติดคูลดาวน์ และไม่เสียขวด

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("ใส่ของแล้วค่าพลังเพิ่ม ใส่ชิ้นใหม่ช่องเดิมสลับกัน", ...);
it("ถอดใส่เกราะซ้ำ 10 ครั้ง HP ไม่เพิ่ม", ...);
it("ขายรหัสเดิมซ้ำได้ทองครั้งเดียว ขายชิ้นที่ใส่อยู่ไม่ได้", ...);
it("ทองไม่พอซื้อไม่ได้และไม่ติดลบ", ...);
it("กระเป๋าเต็ม: ได้ธรรมดาขายชิ้นใหม่ ได้ตำนานขายชิ้นธรรมดาที่ถูกที่สุด ถ้าทั้งกระเป๋าหายากขึ้นไปขายชิ้นใหม่", ...);
it("กระเป๋าเต็มยังสลับของได้ แต่ถอดและซื้อไม่ได้", ...);
it("ยาฟื้น 40% ติดคูลดาวน์ 8 วินาที HP เต็มไม่เสียขวด", ...);
it("ดูดเลือดฟื้นตามดาเมจจริง ท่าวงกว้างครึ่งเดียว ไม่เกิน 25% ต่อวินาที", ...);
it("กำลังสู้อยู่ HP ยังฟื้น 0.5% ต่อวินาที ตายแล้วไม่ฟื้น", ...);
it("พักแล้วฟื้น 4.5% ต่อวินาที", ...);
it("แผลฉกรรจ์ลดฟื้นฟู พัก ดูดเลือด และยาลง 40% ครบ 3 วินาทีแล้วกลับมาเต็ม โดนซ้ำต่อเวลาแต่ไม่ซ้อน", ...);
it("ก็อบลินตีโดนติดแผลฉกรรจ์ หลบได้ไม่ติด สไลม์กับหมาป่าไม่ทำให้ติด", ...);
it("อัปเลเวลขณะติดแผลฉกรรจ์ยังได้ HP เต็ม", ...);
it("ความเร็วโจมตี 100% ฟันถี่ขึ้นสองเท่า", ...);
it("ตายเสียทอง 5% ปัดลง", ...);
```
- [ ] **Step 2:** `npx vitest run server/test/bag.test.ts server/test/combat.test.ts server/test/skills.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ดตาม Interfaces
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: bag, equipment stats, potions, regen and lifesteal`

### Task 4: รางวัลจากมอนสเตอร์และข้อความกระเป๋า

**Files:** Modify `server/src/combat/FieldCombat.ts`, `server/src/rooms/ZoneRoom.ts`, `shared/src/{protocol,constants}.ts`; Test `server/test/{combat,fieldRoom}.test.ts`

**Interfaces — Produces:**
```ts
/** client → server "sync" ส่งหลังลงทะเบียนตัวรับครบและหลังต่อเน็ตกลับ */
/** server → client "bag" ส่งเฉพาะเจ้าของ เมื่อได้ sync และเมื่อมีอะไรเปลี่ยน ไม่เกินหนึ่งครั้งต่อ tick */
type BagEvent = { gold: number; potions: number; items: Item[]; stats: Stats };
/** server → client "loot" ส่งเฉพาะเจ้าของ */
type LootEvent = { gold: number; item?: Item; sold?: Item };
/** client → server */
type BagAction = { do: "equip" | "unequip"; id: string } | { do: "drink" };    // ข้อความ "item"
type ShopAction = { do: "sell"; id: string } | { do: "sellCommon" } | { do: "buy"; slot: ItemSlot } | { do: "buyPotions"; count: 1 | 5 };  // ข้อความ "shop"
```
- `FieldCombat.kill` ให้ EXP ทอง และ `rollDrop` แก่ทุกคนที่ผ่าน `REWARD_SHARE` แยกกัน แล้วเก็บใน `fighter.loot` ให้ห้องส่ง ผู้ที่ตายก่อนมอนสเตอร์ล้มยังได้รางวัลเหมือน EXP
- `Player` ใน schema เพิ่ม `wounded: boolean` ให้ทุกคนเห็นว่าใครติดแผลฉกรรจ์
- หักทองตอนตายครั้งเดียว ใน tick ที่ `fighter.dead` เริ่มเป็นจริง ก่อนสร้าง snapshot
- ตรวจ `item` และ `shop` ด้วย zod ผิดรูปแบบทิ้ง จำกัดรวมกัน 10 ครั้งต่อวินาทีต่อคน

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("สองคนช่วยกันฆ่าได้ทองทั้งคู่และสุ่มของแยกกัน คนที่ตีไม่ถึง 10% ไม่ได้", ...);
it("ได้ของแล้วอยู่ในฐานข้อมูลทันที", ...);
it("คนอื่นไม่ได้รับข้อความ bag หรือ loot ของเรา และใน state ไม่มีทองหรือของ", ...);
it("sync แล้วได้กระเป๋าปัจจุบัน ต่อเน็ตกลับแล้ว sync อีกครั้งยังได้", ...);
it("ข้อความ item ผิดรูปแบบหรือรหัสที่ไม่มีไม่มีผลและไม่ทำให้หลุด", ...);
it("ตายแล้วทองลด 5% ครั้งเดียว เกิดใหม่ในเมืองของยังครบ", ...);
```
- [ ] **Step 2:** `npx vitest run server/test/combat.test.ts server/test/fieldRoom.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ด และตั้ง `GAME_VERSION = 5`
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS
- [ ] **Step 5: Commit** `feat: gold and item drops`

### Task 5: พ่อค้าในเมือง

**Files:** Modify `shared/src/maps/{types,town}.ts`, `server/src/rooms/ZoneRoom.ts`, `tools/art/build.py`, `client/public/art/credits.json`, `client/src/game/WorldScene.ts`; Create `client/public/art/merchant/`; Test `shared/test/town.test.ts`, `server/test/zoneRoom.test.ts`

**Interfaces — Produces:** `GameMap.shop?: Vec & { text: string }` เมืองวางที่ `{ x: 31 * TILE, y: 21.5 * TILE, text: "กด E ซื้อขายกับพ่อค้า" }` ใช้ระยะ `GATE_RANGE` เดิม
- ข้อความ `shop` ทำงานเมื่อ `map.shop` มีจริงและผู้เล่นอยู่ในระยะเท่านั้น
- ภาพพ่อค้ายืนนิ่ง 1 ท่าจาก ULPC (คนชุดคลุมมีฮู้ด) ผ่าน `ulpc()` ซึ่งล้มเองถ้าไฟล์ไหนไม่มี OGA-BY 3.0 เดินผ่านพ่อค้าได้ จึงไม่ต้องแก้การชน

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("จุดพ่อค้าเดินถึงได้จากจุดเกิด และไม่ทับระยะประตู", ...);
it("ซื้อขายนอกระยะร้านหรือในทุ่งไม่มีผล", ...);
it("ส่งขายชิ้นเดิม 5 ครั้งใน tick เดียว ได้ทองครั้งเดียว", ...);
it("ซื้อแล้วทองกับของในฐานข้อมูลเปลี่ยนพร้อมกัน", ...);
```
- [ ] **Step 2:** `npx vitest run shared/test/town.test.ts server/test/zoneRoom.test.ts` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ด สร้างภาพด้วย `tools/art/build.py`
- [ ] **Step 4:** `npm test` และ `npm run typecheck` Expected: PASS รวมเทสต์เครดิต
- [ ] **Step 5: Commit** `feat: merchant in town`

### Task 6: หน้าต่างกระเป๋า ร้าน และยา

**Files:** Create `client/src/ui/{bagWindow,shopWindow,itemView,toasts}.ts`, `client/public/art/items/*.png`; Modify `client/src/net/connection.ts`, `client/src/main.ts`, `client/src/ui/{statRows,skillBar,hud}.ts`, `client/src/game/{keyboard,skills}.ts`, `client/src/style.css`, `tools/art/build.py`, `client/public/art/credits.json`; Test `client/test/{itemView,skills,statsWindow}.test.ts`, `e2e/smoke.spec.ts`

**Interfaces — Consumes:** ข้อความจาก Task 4-5 **Produces:** `compareRows(item: Item, worn: Item | undefined): { name: string; value: string; diff: number }[]` รวมค่าที่ชิ้นเก่ามีแต่ชิ้นใหม่ไม่มีเป็นค่าลบ
- เพิ่มปุ่ม `KeyI` กระเป๋า, `KeyQ` ยา ปุ่มยาอยู่ข้างแถบสกิลพร้อมจำนวนและคูลดาวน์ `E` ใกล้พ่อค้าเปิดร้าน เดินออกนอกระยะแล้วร้านปิดเอง `Esc` ปิดหน้าต่างบนสุดก่อน
- เดินและสู้ได้ขณะเปิดกระเป๋า คลิกในหน้าต่างไม่ทำให้ฟัน กระเป๋ากับค่าพลังเปิดพร้อมกันแล้วไม่ทับกันที่ 1280x720 จอแคบกว่านั้นเปิดได้ทีละหน้าต่าง
- `statRows` ใช้ `stats` จาก `BagEvent` แทน `playerStats(level)` และเพิ่มแถวความเร็วโจมตี เร่งสกิล และฟื้นฟู (แสดงเป็น HP ต่อวินาที เช่น "1.2 /วินาที") ขณะติดแผลฉกรรจ์ แถบ HP ของเราเปลี่ยนเป็นสีเข้มพร้อมคำว่า "แผลฉกรรจ์" `Skills` คิดคูลดาวน์ด้วย `cooldownMs(..., stats.haste)` มิฉะนั้นพุ่งชนจะไม่เริ่มทันทีเมื่อมีเร่งสกิล
- ป้ายได้ของแสดงไม่เกิน 4 ป้าย ป้ายละ 4 วินาที คลิกทะลุได้ ทองธรรมดาไม่ขึ้นป้าย แค่ตัวเลขทองเพิ่ม ของที่ถูกขายเพราะกระเป๋าเต็มต้องบอกว่า "กระเป๋าเต็ม ขาย ... ได้ N ทอง"
- ขายชิ้นหายากขึ้นไปต้องกดซ้ำเพื่อยืนยันบนปุ่มเดิม ไม่ใช้ `confirm()`
- ไอคอนโหลดจาก commit `a6ea1655db5c044829d9eea19a232fa6fcac87b0` ของ `crawl/tiles` โฟลเดอร์ `releases/Nov-2015/item/` สคริปต์ต้องล้มถ้าชื่อไฟล์อยู่ใน `TILES_UNDER_UNKNOWN_LICENSE.md`

- ทองเริ่มต้นในเทสต์เบราว์เซอร์มาจากค่า `E2E_START_GOLD` ที่ `main.ts` ใช้ตั้งค่าเริ่มต้นของคอลัมน์ `gold` หลัง migrate เฉพาะเมื่อ `config.production` เป็น false มีเทสต์ใน `server/test/config.test.ts` ว่าเกมจริงไม่สนใจค่านี้

- [ ] **Step 1: เขียนเทสต์ที่ล้ม**
```ts
it("เกมจริงไม่ใช้ E2E_START_GOLD", ...);
it("เทียบของ: เพิ่ม ลด และค่าที่หายไปแสดงครบ ไม่มีชิ้นเดิมถือว่าเทียบกับ 0", ...);
it("เร่งสกิล 100% คูลดาวน์ที่เห็นเหลือครึ่งเดียว", ...);
it("ค่าพลังรวมของที่ใส่", ...);
// e2e
test("ซื้อดาบจากพ่อค้า ใส่แล้วพลังโจมตีเพิ่ม รีเฟรชแล้วยังอยู่", ...);   // ทองเริ่มต้น 200
test("ดื่มยาแล้ว HP เพิ่มและจำนวนยาลด กระเป๋าเปิดปิดด้วย I และ Esc", ...);
```
- [ ] **Step 2:** `npx vitest run client` Expected: FAIL
- [ ] **Step 3:** เขียนโค้ด
- [ ] **Step 4:** `npm test`, `npm run typecheck`, `npm run e2e` Expected: PASS
- [ ] **Step 5: Commit** `feat: bag, shop and potion UI`

### Task 7: ปรับสมดุล เอกสาร และตรวจรวม

**Files:** Create `tools/balance/pace.ts`; Modify `docs/superpowers/specs/2026-12-30-web-mmorpg-design.md`, `README.md`, `shared/src/items/items.ts` หรือ `shared/src/combat/leveling.ts` ถ้าต้องปรับ

- [ ] **Step 1:** ย้ายตัวจำลองเข้า `tools/balance/pace.ts` ให้ใช้ `Bag` และของดรอปจริง ใส่ชิ้นที่ดีกว่าเอง ซื้อของร้านเมื่อทองพอ และดื่มยาเมื่อ HP ต่ำกว่า 40% รัน 4 seed พร้อมกัน Expected: ทุก seed ถึงเลเวล 10 ใน 1.5-3 ชั่วโมงของเวลาในเกม ถ้าไม่ถึงให้ปรับ `XP_TO_NEXT` ราคาในร้าน หรือค่าฟื้นฟู แล้วบอกเจ้าของว่าเปลี่ยนอะไร
- [ ] **Step 2:** แก้แบบเกม: ของเข้ากระเป๋าเอง, ของเก็บเป็น `jsonb` ในตาราง `characters`, ร้านขายของธรรมดา, ความเร็วเดินบนของเลื่อนออกไป, เพิ่มฟื้นฟูและแผลฉกรรจ์ในตารางค่าพลัง และเพิ่มปุ่ม I, Q, E ใน `README.md`
- [ ] **Step 3:** ถ่ายภาพกระเป๋า ร้าน และป้ายได้ของที่ 1280x720, 1920x1080 และ 800x600 ให้เจ้าของดู
- [ ] **Step 4:** `npm run typecheck`, `npm test`, `npm run e2e` Expected: PASS ทั้งหมด
- [ ] **Step 5: Commit** `docs: item rules and balance tool` แล้วหยุดรอเจ้าของก่อน push

## หลังขึ้นเกมจริง

ถ้าต้อง Rollback กลับไปรุ่นก่อน ของและทองยังอยู่ในฐานข้อมูลแต่มองไม่เห็นจนกว่าจะอัปเดตใหม่
