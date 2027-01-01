import type { Vec } from "./movement.ts";
import type { Hit } from "./combat/damage.ts";
import type { PointKey, Points } from "./combat/awaken.ts";
import type { Job, ShotKind } from "./combat/jobs.ts";
import type { Stats } from "./combat/stats.ts";
import type { Item, ItemSlot } from "./items/items.ts";

export type Axis = -1 | 0 | 1;
/** client → server "move": หนึ่งก้าวต่อหนึ่ง tick dash คือมุมพุ่ง ส่งติดกัน LEAP[อาชีพ].ticks ก้าว */
export type MoveInput = { seq: number; dx: Axis; dy: Axis; dash?: number };
/** client → server "chat" */
export type ChatSend = { text: string };
/** server → client "chat" */
export type ChatEvent = { kind: "player" | "system"; from?: string; text: string };

/** WebSocket close code ของเกม TRAVEL และ WRONG_ZONE ให้ถามพื้นที่แล้วเข้าใหม่ทันที ที่เหลือห้ามต่อใหม่เอง */
export const CLOSE = { REPLACED: 4100, IDLE: 4101, BANNED: 4102, TRAVEL: 4103, WRONG_ZONE: 4104 } as const;
/** server → client "closing" ส่งก่อนปิดเสมอ เพราะพร็อกซีของ Render ไม่ส่งสัญญาณปิดและรหัสต่อให้เบราว์เซอร์ */
export type ClosingEvent = { code: number };
/** client → server "aim" ส่งเมื่อเปลี่ยน angle เป็นเรเดียน 0 = ขวา เพิ่มตามเข็มนาฬิกา */
export type AimInput = { angle: number; attacking: boolean };
/** client → server "skill" สกิลช่อง 2 (พุ่ง) อยู่ใน MoveInput แทน */
export type SkillInput = { slot: 1 | 3; angle: number };
export type SkillSlot = 1 | 2 | 3;
/** server → client "fx" รวมเป็นชุดต่อ tick id คือ sessionId หรือรหัสมอนสเตอร์ */
export type FxEvent =
  | { t: "swing"; id: string; angle: number; skill?: SkillSlot }
  | { t: "hit"; from: string; to: string; kind: Hit["kind"]; amount: number }
  | { t: "die"; id: string }
  | { t: "level"; id: string; level: number }
  | { t: "awaken"; id: string; awakens: number }
  /** ไคลเอนต์เดินภาพกระสุนเองจนได้ shotEnd หรือสุดระยะ */
  | { t: "shot"; id: number; from: string; kind: ShotKind; x: number; y: number; angle: number }
  | { t: "shotEnd"; id: number; x: number; y: number; burst?: number }
  | { t: "area"; kind: "rain" | "ice"; x: number; y: number; radius: number; ms: number };
/** client → server "job" เลือกได้ครั้งเดียวและเฉพาะในเมือง */
export type JobChoice = { job: Job };
/** client → server "awaken" ใช้ได้ที่แท่นเมื่อเลเวลเต็ม job คืออาชีพที่จะเกิดเป็น */
export type AwakenChoice = { job: Job };
/** client → server "points" ใช้ได้เฉพาะที่แท่น */
export type PointAction = { do: "spend"; key: PointKey } | { do: "reset" };

/** server → client "bag" ส่งเฉพาะเจ้าของ หลังไคลเอนต์ส่ง "sync" แล้วส่งอีกเมื่อมีอะไรเปลี่ยน stats รวมของที่ใส่และการตื่นพลังแล้ว */
export type BagEvent = { gold: number; potions: number; items: readonly Item[]; stats: Stats; points: Points };
/** server → client "loot" ส่งเฉพาะเจ้าของ gold ติดลบคือทองที่เสียตอนตาย at คือจุดที่มอนสเตอร์ตาย sold คือชิ้นที่ขายให้เองเพราะกระเป๋าเต็ม */
export type LootEvent = { gold: number; xp?: number; at?: Vec; item?: Item; sold?: Item };
/** server → client "heal" ส่งเฉพาะเจ้าของ HP ที่ฟื้นจริงจากดูดเลือดและยา */
export type HealEvent = { amount: number };
/** client → server "item" */
export type BagAction = { do: "equip" | "unequip"; id: string } | { do: "drink" };
/** client → server "shop" ใช้ได้เฉพาะตอนยืนใกล้พ่อค้า */
export type ShopAction = { do: "sell"; id: string } | { do: "sellCommon" } | { do: "buy"; slot: ItemSlot } | { do: "buyPotions"; count: 1 | 5 };
/** client → server "upgrade" ใช้ได้เฉพาะที่ทั่ง to ต้องเป็นขั้นถัดไปพอดี ข้อความซ้ำจึงไม่ตีสองขั้น */
export type UpgradeAction = { id: string; to: number; material?: string };
/** server → client "upgraded" ส่งเฉพาะเจ้าของ plus คือขั้นหลังตี */
export type UpgradeEvent = { id: string; ok: boolean; plus: number };
