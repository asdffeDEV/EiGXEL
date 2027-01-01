import { type FxEvent, type GameMap, RAIN, SHOTS, type ShotDef, type ShotKind, TICK_RATE, type Vec, distance, stopsShot } from "@mmo/shared";
import type { Fighter } from "./Fighter.ts";
import type { Monster } from "./Monster.ts";

/** ตรวจการชนทุกระยะเท่านี้ เล็กกว่ามอนสเตอร์และต้นไม้ทุกแบบ กระสุนจึงไม่ข้ามอะไรไป */
const SUBSTEP = 4;

/** harmless = ยิงจากเขตปลอดภัย เห็นกระสุนแต่ไม่มีผล */
interface Cast { owner: Fighter; multiplier: number; harmless: boolean }
interface Shot extends Cast { id: number; kind: ShotKind; x: number; y: number; angle: number; travelled: number; hit: Set<string> }
interface Rain extends Cast { x: number; y: number; waves: number; nextAt: number }

type OnHit = (owner: Fighter, monster: Monster, multiplier: number, area: boolean) => void;

/** กระสุนและฝนธนูที่ยังไม่จบของพื้นที่หนึ่ง */
export class Shots {
  private shots: Shot[] = [];
  private rains: Rain[] = [];
  private lastId = 0;

  constructor(private readonly map: GameMap) {}

  fire(kind: ShotKind, angle: number, cast: Cast): FxEvent {
    const id = ++this.lastId;
    const { x, y, id: from } = cast.owner;
    this.shots.push({ ...cast, id, kind, x, y, angle, travelled: 0, hit: new Set() });
    return { t: "shot", id, from, kind, x, y, angle };
  }

  rain({ x, y }: Vec, now: number, cast: Cast): FxEvent {
    this.rains.push({ ...cast, x, y, waves: RAIN.waves, nextAt: now + RAIN.everyMs });
    return { t: "area", kind: "rain", x, y, radius: RAIN.radius, ms: RAIN.waves * RAIN.everyMs };
  }

  /** present คือคนที่ยังอยู่ในห้องและไม่ตาย กระสุนของคนอื่นหายไป */
  tick(now: number, monsters: Iterable<Monster>, present: ReadonlySet<Fighter>, onHit: OnHit): FxEvent[] {
    const targets = [...monsters];
    const events: FxEvent[] = [];
    this.shots = this.shots.filter((shot) => {
      const owned = present.has(shot.owner);
      if (owned && !this.fly(shot, targets, onHit)) return true;
      const { burst } = SHOTS[shot.kind] as ShotDef;
      events.push({ t: "shotEnd", id: shot.id, x: shot.x, y: shot.y, ...(owned && burst ? { burst } : {}) });
      return false;
    });
    this.rains = this.rains.filter((rain) => {
      if (!present.has(rain.owner)) return false;
      if (now < rain.nextAt) return true;
      rain.nextAt += RAIN.everyMs;
      if (!rain.harmless) this.blast(rain, RAIN.radius, targets, onHit);
      return --rain.waves > 0;
    });
    return events;
  }

  /** เดินหนึ่ง tick คืน true เมื่อจบ */
  private fly(shot: Shot, targets: Monster[], onHit: OnHit): boolean {
    const { speed, range, radius, pierce, burst } = SHOTS[shot.kind] as ShotDef;
    const goal = Math.min(range, shot.travelled + speed / TICK_RATE);
    while (shot.travelled < goal) {
      const step = Math.min(SUBSTEP, goal - shot.travelled);
      const next = { x: shot.x + Math.cos(shot.angle) * step, y: shot.y + Math.sin(shot.angle) * step };
      // ระเบิดก่อนถึงกำแพง ไม่ใช่ในกำแพง
      if (stopsShot(this.map, next)) return this.end(shot, targets, onHit);
      shot.travelled += step;
      Object.assign(shot, next);
      const touched = targets
        .filter((m) => touchable(m) && !shot.hit.has(m.id) && distance(shot, m) <= radius + m.def.radius)
        .sort((a, b) => distance(shot, a) - distance(shot, b));
      if (pierce) {
        for (const monster of touched) {
          shot.hit.add(monster.id);
          if (!shot.harmless) onHit(shot.owner, monster, shot.multiplier, true);
        }
      } else if (touched[0]) {
        if (!burst && !shot.harmless) onHit(shot.owner, touched[0], shot.multiplier, false);
        return this.end(shot, targets, onHit);
      }
    }
    return shot.travelled >= range && this.end(shot, targets, onHit);
  }

  private end(shot: Shot, targets: Monster[], onHit: OnHit): true {
    const { burst } = SHOTS[shot.kind] as ShotDef;
    if (burst && !shot.harmless) this.blast(shot, burst, targets, onHit);
    return true;
  }

  private blast({ x, y, owner, multiplier }: Cast & Vec, radius: number, targets: Monster[], onHit: OnHit): void {
    for (const monster of targets) if (touchable(monster) && distance({ x, y }, monster) <= radius + monster.def.radius) onHit(owner, monster, multiplier, true);
  }
}

/** ตัวที่กำลังกลับบ้านตีไม่เข้า ส่วนตัวที่เพิ่งตายใน tick นี้ยังนับส่วนแบ่งให้ */
const touchable = (monster: Monster): boolean => monster.hittable || monster.hp <= 0;
