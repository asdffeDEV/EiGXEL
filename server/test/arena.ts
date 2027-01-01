import { type FxEvent, type GameMap, type Job, type MONSTERS, buildMap } from "@mmo/shared";
import type { Bag } from "../src/characters/Bag.ts";
import { FieldCombat } from "../src/combat/FieldCombat.ts";
import { Fighter } from "../src/combat/Fighter.ts";

export const TICK = 50;
/** ทุ่งโล่งล้วน มอนสเตอร์หนึ่งชนิดตามที่ขอ */
export const arena = (spawns: GameMap["spawns"], safe?: GameMap["safe"], rows = Array.from({ length: 60 }, () => ".".repeat(60))) => buildMap({
  id: "field", name: "ลานทดสอบ", theme: "x", rows,
  objects: [], lights: [], gates: [], spawn: { x: 480, y: 480 }, spawns, safe,
});
export const spawn = (kind: keyof typeof MONSTERS, level: number, count = 1): GameMap["spawns"] => [{ kind, level: [level, level], count, x: 29, y: 29, w: 2, h: 2 }];

export function setup(map: GameMap, random = () => 0.5) {
  const combat = new FieldCombat(map, { random });
  let now = 1_000_000;
  const fighters: Fighter[] = [];
  const events: FxEvent[] = [];
  return {
    combat, fighters, events,
    get now() { return now; },
    get monster() { return [...combat.monsters.values()][0]!; },
    add(id: string, x: number, y: number, level = 5, bag?: Bag, job: Job | null = null) {
      const fighter = new Fighter({ id, accountId: `acc-${id}`, x, y, level, xp: 0, hp: null, mana: null, job }, bag);
      fighters.push(fighter);
      return fighter;
    },
    run(ms: number, each: () => void = () => {}) {
      const seen: FxEvent[] = [];
      for (let t = 0; t < ms; t += TICK) {
        now += TICK;
        each();
        seen.push(...combat.tick(now, fighters));
      }
      events.push(...seen);
      return seen;
    },
  };
}
export const facingTo = (f: Fighter, target: { x: number; y: number }) => { f.angle = Math.atan2(target.y - f.y, target.x - f.x); };
export const hitsOn = (events: FxEvent[], id: string) => events.filter((e) => e.t === "hit" && e.to === id);
