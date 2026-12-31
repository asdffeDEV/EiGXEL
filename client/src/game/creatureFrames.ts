import type { MonsterKind } from "@mmo/shared";

export type CreaturePose = "stand" | "walk" | "attack" | "die";
interface CreatureArt {
  url: string;
  /** คอลัมน์แรกและจำนวนภาพของท่าเดิน */
  walkFrom: number;
  walk: number;
  /** ท่าขึ้นลงกับซ้ายขวาอาจมีจำนวนภาพไม่เท่ากัน */
  attack: [vertical: number, sideways: number];
  /** 0 = ไม่มีท่าตาย ใช้ยุบตัวแทน */
  death: number;
  /** ระยะเดินต่อหนึ่งภาพ */
  stride: number;
}

const COLUMNS = 8;
const FACINGS = ["up", "left", "down", "right"];

export const CREATURES: Record<MonsterKind, CreatureArt> = {
  slime: { url: "/art/monsters-sa/slime.png", walkFrom: 0, walk: 3, attack: [3, 4], death: 0, stride: 5 },
  wolf: { url: "/art/monsters/wolf.png", walkFrom: 1, walk: 5, attack: [5, 5], death: 4, stride: 7 },
  goblin: { url: "/art/monsters/goblin.png", walkFrom: 0, walk: 8, attack: [3, 3], death: 4, stride: 4 },
};

/** progress 0-1 ของท่า ส่วนท่าเดินคือเศษของรอบก้าว */
export function creatureFrame(kind: MonsterKind, pose: CreaturePose, facing: string, progress: number): number {
  const { walkFrom, walk, attack, death } = CREATURES[kind];
  const row = FACINGS.includes(facing) ? FACINGS.indexOf(facing) : 2;
  const pick = (count: number) => Math.min(count - 1, Math.floor(progress * count));
  if (pose === "walk") return row * COLUMNS + walkFrom + pick(walk);
  if (pose === "attack") return (row + 4) * COLUMNS + pick(attack[row % 2]!);
  if (pose === "die" && death > 0) return (row + 8) * COLUMNS + pick(death);
  return row * COLUMNS;
}
