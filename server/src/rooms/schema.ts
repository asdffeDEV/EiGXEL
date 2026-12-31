import { type SchemaType, schema, t } from "@colyseus/schema";

export const Player = schema({
  name: t.string(),
  x: t.float32(),
  y: t.float32(),
  /** up | down | left | right */
  facing: t.string(),
  /** ก้าวล่าสุดที่เซิร์ฟเวอร์คำนวณแล้ว ไคลเอนต์ใช้เทียบกับที่เดินล่วงหน้าไป */
  lastSeq: t.uint32(),
  online: t.boolean(),
}, "Player");
export type Player = SchemaType<typeof Player>;

export const ZoneState = schema({
  /** key คือ sessionId */
  players: t.map(Player),
  /** จำนวนคนออนไลน์ทุกพื้นที่ */
  online: t.uint16(),
}, "ZoneState");
export type ZoneState = SchemaType<typeof ZoneState>;
