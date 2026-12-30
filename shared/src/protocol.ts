export type Axis = -1 | 0 | 1;
/** client → server "move": หนึ่งก้าวต่อหนึ่ง tick */
export type MoveInput = { seq: number; dx: Axis; dy: Axis };
/** client → server "chat" */
export type ChatSend = { text: string };
/** server → client "chat" */
export type ChatEvent = { kind: "player" | "system"; from?: string; text: string };

/** WebSocket close code ที่ไคลเอนต์ต้องไม่ต่อใหม่เอง */
export const CLOSE = { REPLACED: 4100, IDLE: 4101, BANNED: 4102 } as const;
