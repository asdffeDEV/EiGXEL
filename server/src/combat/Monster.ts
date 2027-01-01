import {
  ICE, LEASH, MONSTERS, type MonsterDef, type MonsterKind, type SpawnArea, type Stats, TICK_RATE, TILE, type Vec, distance, facingOf, monsterStats, slide,
} from "@mmo/shared";
import type { Fighter } from "./Fighter.ts";
import { type Ground, clearLine, findPath } from "./pathfinding.ts";

/** ไม่มีผู้เล่นในระยะนี้ให้หยุดเดินเล่น */
const SLEEP_RANGE = 400;
const WANDER_RANGE = 48;
const REPATH_MS = 500;
const STUCK_MS = 2000;

type Mode = "idle" | "chase" | "windup" | "rest" | "return";

export interface World {
  ground: Ground;
  random: () => number;
  /** ผู้เล่นที่ตีได้ ไม่รวมคนตาย เน็ตหลุด หรืออยู่ในเขตปลอดภัย */
  targets: Fighter[];
  strike: (monster: Monster, target: Fighter) => void;
}

export class Monster {
  readonly kind: MonsterKind;
  readonly home: Vec;
  readonly stats: Stats;
  readonly def: MonsterDef;
  x: number;
  y: number;
  hp: number;
  facing: string = "down";
  /** ดาเมจสะสมต่อบัญชี ใช้แบ่ง EXP */
  readonly damageBy = new Map<string, number>();
  /** เรียกพวกมาช่วยแล้ว หรือถูกเรียกมา จึงไม่เรียกต่อ */
  calledHelp = false;
  private mode: Mode = "idle";
  private target: Fighter | undefined;
  private modeUntil = 0;
  private wanderTo: Vec | undefined;
  private path: Vec[] = [];
  private repathAt = 0;
  private slowUntil = 0;
  private stuckSince: number | undefined;

  constructor(readonly id: string, readonly area: SpawnArea, readonly level: number, home: Vec) {
    this.kind = area.kind;
    this.def = MONSTERS[area.kind];
    this.stats = monsterStats(area.kind, level);
    this.hp = this.stats.hp;
    this.home = { x: home.x, y: home.y };
    this.x = home.x;
    this.y = home.y;
  }

  get pose(): "walk" | "attack" | "return" {
    return this.mode === "windup" ? "attack" : this.mode === "return" ? "return" : "walk";
  }

  /** ตัวที่กำลังกลับบ้านตีไม่เข้า */
  get hittable(): boolean { return this.mode !== "return" && this.hp > 0; }

  /** กำลังไล่ใครอยู่ */
  get busy(): boolean { return this.target !== undefined; }

  /** โดนซ้ำเริ่มนับใหม่ ไม่ช้าลงกว่าเดิม */
  slow(until: number): void { this.slowUntil = Math.max(this.slowUntil, until); }

  slowed(now: number): boolean { return now < this.slowUntil; }

  provoke(by: Fighter): void {
    if (this.target) return;
    this.target = by;
    this.setMode("chase");
  }

  think(now: number, world: World): void {
    switch (this.mode) {
      case "idle": return this.idle(now, world);
      case "chase": return this.chase(now, world);
      case "windup":
        if (now < this.modeUntil) return;
        if (this.target && world.targets.includes(this.target) && distance(this, this.target) <= this.def.reach) world.strike(this, this.target);
        this.setMode("rest", now + this.def.restMs);
        return;
      case "rest":
        if (now >= this.modeUntil) this.setMode("chase");
        return;
      case "return":
        if (distance(this, this.home) < 4) return this.setMode("idle", now + 1000);
        // กลับทางเดิมไม่ได้ก็วางที่จุดเกิดเลย
        if (!this.walkTo(this.home, 1.5, now, world)) Object.assign(this, this.home);
    }
  }

  private setMode(mode: Mode, until = 0): void {
    this.mode = mode;
    this.modeUntil = until;
    this.path = [];
    this.repathAt = 0;
    this.stuckSince = undefined;
  }

  private goHome(): void {
    this.target = undefined;
    this.calledHelp = false;
    this.hp = this.stats.hp;
    this.slowUntil = 0;
    this.damageBy.clear();
    this.setMode("return");
  }

  private nearest(world: World, wanted: (f: Fighter, away: number) => boolean): Fighter | undefined {
    let best: Fighter | undefined, bestAway = Infinity;
    for (const fighter of world.targets) {
      const away = distance(this, fighter);
      if (away < bestAway && wanted(fighter, away)) [best, bestAway] = [fighter, away];
    }
    return best;
  }

  private idle(now: number, world: World): void {
    const seen = this.nearest(world, (_, away) => away <= this.def.aggro);
    if (seen) return this.provoke(seen);
    if (now < this.modeUntil) return;
    if (this.wanderTo) {
      if (distance(this, this.wanderTo) > 3 && this.walkTo(this.wanderTo, 0.4, now, world)) return;
      this.wanderTo = undefined;
      this.modeUntil = now + 1500 + world.random() * 3000;
      return;
    }
    if (!world.targets.some((f) => distance(this, f) < SLEEP_RANGE)) return;
    const { x, y, w, h } = this.area;
    const to = {
      x: Math.min(Math.max(this.home.x + (world.random() * 2 - 1) * WANDER_RANGE, x * TILE + 8), (x + w) * TILE - 8),
      y: Math.min(Math.max(this.home.y + (world.random() * 2 - 1) * WANDER_RANGE, y * TILE + 8), (y + h) * TILE - 8),
    };
    if (clearLine(world.ground, this, to)) this.wanderTo = to;
  }

  private chase(now: number, world: World): void {
    if (distance(this, this.home) > LEASH) return this.goHome();
    if (!this.target || !world.targets.includes(this.target)) {
      this.target = this.nearest(world, (f, away) => away <= this.def.aggro || (this.damageBy.has(f.accountId) && away <= LEASH));
      if (!this.target) return this.goHome();
    }
    this.wanderTo = undefined;
    if (distance(this, this.target) <= this.def.reach - 4) {
      this.facing = facingOf(this.target.x - this.x, this.target.y - this.y);
      return this.setMode("windup", now + this.def.windupMs);
    }
    if (!this.walkTo(this.target, 1, now, world)) this.goHome();
  }

  /** คืน false เมื่อติดอยู่กับที่นานเกินไป */
  private walkTo(goal: Vec, pace: number, now: number, { ground }: World): boolean {
    let to = goal;
    if (clearLine(ground, this, goal)) {
      this.path = [];
      this.repathAt = 0;
    } else {
      if (now >= this.repathAt) {
        this.path = findPath(ground, this, goal);
        this.repathAt = now + REPATH_MS;
      }
      if (this.path[0] && distance(this, this.path[0]) < 3) this.path.shift();
      to = this.path[0] ?? goal;
    }
    const away = distance(this, to);
    const step = Math.min((this.def.speed * pace * (this.slowed(now) ? ICE.slow : 1)) / TICK_RATE, away);
    const before = { x: this.x, y: this.y };
    if (step > 0) Object.assign(this, slide(ground.blocked, this, ((to.x - this.x) / away) * step, ((to.y - this.y) / away) * step));
    this.facing = facingOf(to.x - before.x, to.y - before.y);
    if (distance(this, before) >= step * 0.3) {
      this.stuckSince = undefined;
      return true;
    }
    this.stuckSince ??= now;
    return now - this.stuckSince < STUCK_MS;
  }
}
