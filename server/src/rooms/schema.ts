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
  level: t.uint8(),
  /** EXP ภายในเลเวลปัจจุบัน */
  xp: t.uint32(),
  hp: t.uint16(),
  maxHp: t.uint16(),
  mana: t.uint16(),
  maxMana: t.uint16(),
  dead: t.boolean(),
  guarding: t.boolean(),
  wounded: t.boolean(),
  /** ว่าง = ยังไม่เลือกอาชีพ */
  job: t.string(),
  /** จำนวนครั้งที่ตื่นพลัง */
  awakens: t.uint32(),
}, "Player");
export type Player = SchemaType<typeof Player>;

export const MonsterState = schema({
  kind: t.string(),
  level: t.uint8(),
  x: t.float32(),
  y: t.float32(),
  facing: t.string(),
  hp: t.uint16(),
  maxHp: t.uint16(),
  /** walk | attack | return */
  pose: t.string(),
  /** โดนวงน้ำแข็งอยู่ */
  slowed: t.boolean(),
}, "Monster");
export type MonsterState = SchemaType<typeof MonsterState>;

export const ZoneState = schema({
  /** key คือ sessionId */
  players: t.map(Player),
  monsters: t.map(MonsterState),
  /** จำนวนคนออนไลน์ทุกพื้นที่ */
  online: t.uint16(),
}, "ZoneState");
export type ZoneState = SchemaType<typeof ZoneState>;
