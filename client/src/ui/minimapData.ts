import { FOOTPRINT, type GameMap, MONSTERS, type MonsterKind, type ObjectType } from "@mmo/shared";

/** แยกชนิดด้วยทั้งสีและรูปทรง คนที่แยกสียากจึงดูออก */
export const MARKERS: Record<MonsterKind, { shape: "circle" | "diamond" | "triangle"; color: string }> = {
  slime: { shape: "circle", color: "#8fe36b" },
  wolf: { shape: "diamond", color: "#ffb04a" },
  goblin: { shape: "triangle", color: "#ff6b5e" },
};
const GROUND: Record<string, string> = { ".": "#2c3b2e", ",": "#5d4c37", s: "#55555f", "~": "#234a70", F: "#141d18" };
const BUILDING = "#8d816f";
const OBJECTS: Partial<Record<ObjectType, string>> = { castle: BUILDING, tower: BUILDING, house: BUILDING, gate: BUILDING, fountain: "#4f86b5", altar: "#b88cff", pine: "#1b2a20" };

/** สีของทุกช่อง เรียงซ้ายไปขวา บนลงล่าง */
export function terrain({ width, tiles, objects }: GameMap): string[] {
  const colors = tiles.map((tile) => GROUND[tile] ?? GROUND["."]!);
  for (const { type, x, y } of objects) {
    const color = OBJECTS[type];
    if (!color) continue;
    const { w, h } = FOOTPRINT[type];
    for (let ty = y - h + 1; ty <= y; ty++) for (let tx = x; tx < x + w; tx++) colors[ty * width + tx] = color;
  }
  return colors;
}

/** ชนิดมอนสเตอร์ในพื้นที่ พร้อมช่วงเลเวล */
export function legendOf({ spawns }: GameMap): { kind: MonsterKind; text: string }[] {
  return [...new Set(spawns.map((area) => area.kind))].map((kind) => {
    const levels = spawns.filter((area) => area.kind === kind).flatMap((area) => area.level);
    return { kind, text: `${MONSTERS[kind].name} ${Math.min(...levels)}-${Math.max(...levels)}` };
  });
}

const NEW_MS = 2000;

/** จำว่ามอนสเตอร์ตัวไหนเพิ่งเกิด ชุดแรกที่เห็นหลังเข้าพื้นที่ไม่นับ */
export class Newcomers {
  private born: Map<string, number> | undefined;

  reset(): void { this.born = undefined; }

  update(ids: Iterable<string>, now: number): void {
    const present = [...ids];
    if (!this.born && present.length === 0) return;
    const first = !this.born;
    this.born = new Map(present.map((id) => [id, this.born?.get(id) ?? (first ? -Infinity : now)]));
  }

  isNew(id: string, now: number): boolean { return now - (this.born?.get(id) ?? -Infinity) < NEW_MS; }
}
