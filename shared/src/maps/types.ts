import { TILE } from "../constants.ts";
import type { MonsterKind } from "../combat/monsters.ts";
import type { Vec } from "../movement.ts";

export type ZoneId = "town" | "field";

/** พื้นที่ชนของสิ่งของแต่ละชนิด หน่วยเป็นช่อง */
export const FOOTPRINT = {
  castle: { w: 14, h: 10 },
  tower: { w: 3, h: 8 },
  house: { w: 5, h: 4 },
  gate: { w: 6, h: 2 },
  fountain: { w: 2, h: 2 },
  altar: { w: 1, h: 1 },
  anvil: { w: 2, h: 1 },
  forge: { w: 2, h: 1 },
  pine: { w: 1, h: 1 },
  barrel: { w: 1, h: 1 },
  grave: { w: 1, h: 1 },
  torch: { w: 1, h: 1 },
} as const;
export type ObjectType = keyof typeof FOOTPRINT;

/** x,y คือช่องล่างซ้ายของพื้นที่ชน */
export interface MapObject { type: ObjectType; x: number; y: number }
/** x,y หน่วยเดียวกับตำแหน่งผู้เล่น */
export interface MapLight { x: number; y: number; kind: "torch" | "window" }
/** ไม่มี to = ยังปิดอยู่ */
export interface MapGate { x: number; y: number; text: string; to?: { zone: ZoneId; x: number; y: number } }
/** ยืนห่างประตูได้ไม่เกินนี้จึงใช้ได้ */
export const GATE_RANGE = TILE * 2.5;
/** x,y,w,h หน่วยเป็นช่อง */
export interface SpawnArea { kind: MonsterKind; level: [from: number, to: number]; count: number; x: number; y: number; w: number; h: number }

export interface GameMap {
  id: ZoneId;
  name: string;
  /** ชื่อธีมที่ไคลเอนต์ใช้เลือกภาพ เซิร์ฟเวอร์ไม่ใช้ */
  theme: string;
  /** หน่วยเป็นช่อง */
  width: number;
  height: number;
  /** . หญ้า  , ดิน  s ลานหิน  ~ น้ำ  F ป่าทึบ */
  tiles: string[];
  objects: MapObject[];
  lights: MapLight[];
  gates: MapGate[];
  spawns: SpawnArea[];
  /** จุดที่พ่อค้ายืน ใช้ระยะ GATE_RANGE */
  shop?: Vec & { text: string };
  /** แท่นตื่นพลัง ใช้ระยะ GATE_RANGE */
  altar?: Vec & { text: string };
  /** ทั่งตีบวก ใช้ระยะ GATE_RANGE */
  anvil?: Vec & { text: string };
  /** วงที่มอนสเตอร์ไม่เข้า */
  safe?: Vec & { radius: number };
  solid: boolean[];
  spawn: Vec;
}

const SOLID_GROUND = new Set(["~", "F"]);

export function buildMap({ rows, ...def }: Omit<GameMap, "width" | "height" | "tiles" | "solid" | "spawns"> & { rows: string[]; spawns?: SpawnArea[] }): GameMap {
  const width = rows[0]!.length, height = rows.length;
  if (rows.some((row) => row.length !== width)) throw new Error(`แผนที่ ${def.id}: แถวกว้างไม่เท่ากัน`);
  const tiles = rows.flatMap((row) => [...row]);
  const taken = new Set<number>();
  for (const { type, x, y } of def.objects) {
    const { w, h } = FOOTPRINT[type];
    for (let ty = y - h + 1; ty <= y; ty++) {
      for (let tx = x; tx < x + w; tx++) {
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) throw new Error(`แผนที่ ${def.id}: ${type} อยู่นอกแผนที่`);
        const i = ty * width + tx;
        if (taken.has(i)) throw new Error(`แผนที่ ${def.id}: ${type} ทับของอื่นที่ช่อง ${tx},${ty}`);
        taken.add(i);
      }
    }
  }
  return { spawns: [], ...def, width, height, tiles, solid: tiles.map((tile, i) => SOLID_GROUND.has(tile) || taken.has(i)) };
}

/** แสงของคบเพลิงทุกอันในแผนที่ ลอยอยู่ที่เปลวไฟ */
export const torchLights = (objects: MapObject[]): MapLight[] =>
  objects.filter((o) => o.type === "torch").map((o) => ({ x: (o.x + 0.5) * TILE, y: (o.y - 0.5) * TILE, kind: "torch" }));

/** จุดนี้หยุดกระสุน ของแข็งทุกอย่างยกเว้นน้ำ */
export function stopsShot({ width, height, solid, tiles }: GameMap, { x, y }: Vec): boolean {
  const [tx, ty] = [Math.floor(x / TILE), Math.floor(y / TILE)];
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return true;
  const i = ty * width + tx;
  return solid[i]! && tiles[i] !== "~";
}

/** ยิงจากจุดหนึ่งไปอีกจุดได้โดยไม่มีอะไรบัง */
export function clearShot(map: GameMap, from: Vec, to: Vec): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4);
  for (let i = 1; i <= steps; i++) {
    if (stopsShot(map, { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps })) return false;
  }
  return true;
}
