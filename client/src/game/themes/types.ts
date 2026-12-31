import type { ObjectType } from "@mmo/shared";

export type Rgb = readonly [r: number, g: number, b: number];

export interface GroundArt {
  url: string;
  /** true = แผ่นขอบมน 3 คอลัมน์, false = ลาย 2x2 ช่องต่อกัน */
  edged: boolean;
  /** พื้นที่ถือว่าต่อเนื่องกับพื้นนี้ จึงไม่ต้องมีขอบ */
  joins: string;
}

export interface ObjectArt {
  url: string;
  width: number;
  height: number;
  /** จำนวนแบบให้สุ่ม หรือจำนวนภาพถ้ามี fps */
  frames: number;
  fps?: number;
  /** พิกเซลของภาพที่ยื่นต่ำกว่าขอบล่างของพื้นที่ชน เช่น เงา */
  foot: number;
}

/** หน้าตาของพื้นที่ แผนที่กำหนดว่าอะไรอยู่ตรงไหน ธีมกำหนดว่าหน้าตาเป็นอย่างไร */
export interface Theme {
  id: string;
  /** พื้นหญ้าที่ปูทั้งแผนที่ ผังเดียวกับแผ่นขอบมน */
  base: string;
  ground: Record<string, GroundArt>;
  objects: Record<ObjectType, ObjectArt>;
  light: { ambient: Rgb; torch: number; window: number };
  fog: { color: number; alpha: number };
  particles: "embers" | "none";
}
