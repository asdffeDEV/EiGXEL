import type { Hit } from "./combat/damage.ts";

export type Axis = -1 | 0 | 1;
/** client → server "move": หนึ่งก้าวต่อหนึ่ง tick */
export type MoveInput = { seq: number; dx: Axis; dy: Axis };
/** client → server "chat" */
export type ChatSend = { text: string };
/** server → client "chat" */
export type ChatEvent = { kind: "player" | "system"; from?: string; text: string };

/** WebSocket close code ของเกม TRAVEL และ WRONG_ZONE ให้ถามพื้นที่แล้วเข้าใหม่ทันที ที่เหลือห้ามต่อใหม่เอง */
export const CLOSE = { REPLACED: 4100, IDLE: 4101, BANNED: 4102, TRAVEL: 4103, WRONG_ZONE: 4104 } as const;
/** client → server "aim" ส่งเมื่อเปลี่ยน angle เป็นเรเดียน 0 = ขวา เพิ่มตามเข็มนาฬิกา */
export type AimInput = { angle: number; attacking: boolean };
/** server → client "fx" รวมเป็นชุดต่อ tick id คือ sessionId หรือรหัสมอนสเตอร์ */
export type FxEvent =
  | { t: "swing"; id: string; angle: number }
  | { t: "hit"; from: string; to: string; kind: Hit["kind"]; amount: number }
  | { t: "die"; id: string }
  | { t: "level"; id: string; level: number };
