import { randomUUID } from "node:crypto";
import {
  ATTACK, BASIC_ATTACK, CLEAVE, DASH, type FxEvent, GUARD, type GameMap, ICE, MAX_LEVEL, RAIN, RESPAWN_MS, REWARD_SHARE, SHOTS, type ShotKind, type SkillSlot, type SpawnArea, TILE, type Vec, distance, goldForKill, inArc, isBlocked, rollDrop, rollHit, skillPower, slide, xpForKill,
} from "@mmo/shared";
import type { Fighter } from "./Fighter.ts";
import { Monster } from "./Monster.ts";
import type { Ground } from "./pathfinding.ts";
import { Shots } from "./Shots.ts";

/** การต่อสู้ของพื้นที่หนึ่ง ไม่รู้จักเครือข่าย รับเวลาและตัวสุ่มจากภายนอก */
export class FieldCombat {
  readonly monsters = new Map<string, Monster>();
  private readonly random: () => number;
  private readonly ground: Ground;
  private readonly shots: Shots;
  private respawns: { at: number; area: SpawnArea }[] = [];
  private lastId = 0;
  private events: FxEvent[] = [];

  constructor(private readonly map: GameMap, { random }: { random: () => number }) {
    this.random = random;
    this.shots = new Shots(map);
    this.ground = { width: map.width, height: map.height, blocked: (x, y) => isBlocked(map, x, y) || this.isSafe({ x, y }) };
    for (const area of map.spawns) for (let i = 0; i < area.count; i++) this.spawn(area);
  }

  tick(now: number, fighters: Fighter[]): FxEvent[] {
    this.events = [];
    this.respawns = this.respawns.filter(({ at, area }) => {
      if (now < at) return true;
      this.spawn(area);
      return false;
    });
    for (const fighter of fighters) {
      fighter.update(now);
      this.skills(fighter, now);
      this.swing(fighter, now);
    }
    const present = new Set(fighters.filter((f) => !f.dead));
    this.events.push(...this.shots.tick(now, this.monsters.values(), present, (owner, monster, multiplier, area) => this.hit(owner, monster, multiplier, area, now)));
    // สรุปความตายหลังทุกคนฟันแล้ว คนที่ฟันพร้อมกันใน tick เดียวจึงได้ส่วนแบ่งครบ
    for (const monster of this.monsters.values()) if (monster.hp <= 0) this.kill(monster, now, fighters);
    const world = {
      ground: this.ground,
      random: this.random,
      targets: fighters.filter((f) => f.online && !f.dead && !this.isSafe(f)),
      strike: (monster: Monster, target: Fighter) => this.strike(monster, target, now),
    };
    for (const monster of this.monsters.values()) monster.think(now, world);
    this.separate();
    return this.events;
  }

  private isSafe(at: Vec): boolean {
    return this.map.safe !== undefined && distance(at, this.map.safe) <= this.map.safe.radius;
  }

  private spawn(area: SpawnArea): void {
    let home: Vec;
    let tries = 0;
    do {
      // สุ่มไม่เจอที่ว่างก็ไล่หาทีละช่อง
      const cell = tries < 20 ? Math.floor(this.random() * area.w * area.h) : tries - 20;
      home = { x: (area.x + (cell % area.w) + 0.5) * TILE, y: (area.y + Math.floor(cell / area.w) + 0.5) * TILE };
    } while (this.ground.blocked(home.x, home.y) && ++tries < 20 + area.w * area.h);
    const [from, to] = area.level;
    const level = from + Math.floor(this.random() * (to - from + 1));
    const id = `m${++this.lastId}`;
    this.monsters.set(id, new Monster(id, area, level, home));
  }

  private swing(fighter: Fighter, now: number): void {
    const multiplier = fighter.takeSwing(now);
    if (multiplier === undefined) return;
    this.events.push({ t: "swing", id: fighter.id, angle: fighter.angle });
    const { shot } = ATTACK[fighter.job];
    if (shot) this.fire(fighter, shot, fighter.angle, multiplier);
    else this.sweep(fighter, fighter.angle, { ...BASIC_ATTACK, multiplier }, false, now);
  }

  private skills(fighter: Fighter, now: number): void {
    for (const { slot, angle } of fighter.casts.splice(0)) {
      this.events.push({ t: "swing", id: fighter.id, angle, skill: slot });
      this.cast(fighter, slot, angle, now);
    }
    if (fighter.job !== "sword") fighter.trail.length = 0;
    for (const at of fighter.trail.splice(0)) {
      for (const monster of this.monsters.values()) {
        if (fighter.dashHit.has(monster.id) || distance(at, monster) > DASH.reach + monster.def.radius) continue;
        fighter.dashHit.add(monster.id);
        this.hit(fighter, monster, DASH.multiplier, true, now);
      }
    }
  }

  /** สกิล 2 เป็นการเคลื่อนที่ จัดการใน Fighter.step แล้ว */
  private cast(fighter: Fighter, slot: SkillSlot, angle: number, now: number): void {
    const power = skillPower(fighter.job, slot, fighter.points);
    if (fighter.job === "sword") {
      if (slot === 1) this.sweep(fighter, angle, { ...CLEAVE, multiplier: CLEAVE.multiplier * power }, true, now);
    } else if (fighter.job === "archer") {
      if (slot === 1) this.fire(fighter, "pierce", angle, SHOTS.pierce.multiplier * power);
      if (slot === 3) this.events.push(this.shots.rain(this.rainSpot(fighter, angle), now, { owner: fighter, multiplier: RAIN.multiplier * power, harmless: this.isSafe(fighter) }));
    } else {
      if (slot === 1) this.fire(fighter, "fireball", angle, SHOTS.fireball.multiplier * power);
      if (slot === 3) this.freeze(fighter, ICE.multiplier * power, now);
    }
  }

  private fire(owner: Fighter, kind: ShotKind, angle: number, multiplier: number): void {
    this.events.push(this.shots.fire(kind, angle, { owner, multiplier, harmless: this.isSafe(owner) }));
  }

  private rainSpot(fighter: Fighter, angle: number): Vec {
    let spot = { x: fighter.x + Math.cos(angle) * RAIN.ahead, y: fighter.y + Math.sin(angle) * RAIN.ahead };
    let nearest = Infinity;
    for (const monster of this.monsters.values()) {
      const away = distance(fighter, monster);
      if (away >= nearest || !monster.hittable || !inArc(fighter, angle, RAIN.arc, RAIN.reach, monster, monster.def.radius)) continue;
      nearest = away;
      spot = { x: monster.x, y: monster.y };
    }
    return spot;
  }

  private freeze(fighter: Fighter, multiplier: number, now: number): void {
    const { radius, ms } = ICE;
    this.events.push({ t: "area", kind: "ice", x: fighter.x, y: fighter.y, radius, ms });
    for (const monster of this.monsters.values()) {
      if (distance(fighter, monster) <= radius + monster.def.radius && this.hit(fighter, monster, multiplier, true, now)) monster.slow(now + ms);
    }
  }

  private sweep(fighter: Fighter, angle: number, { arc, range, multiplier }: { arc: number; range: number; multiplier: number }, area: boolean, now: number): void {
    for (const monster of this.monsters.values()) {
      if (inArc(fighter, angle, arc, range, monster, monster.def.radius)) this.hit(fighter, monster, multiplier, area, now);
    }
  }

  /** คืน true เมื่อโดนจริง */
  private hit(fighter: Fighter, monster: Monster, multiplier: number, area: boolean, now: number): boolean {
    // ยืนในเขตปลอดภัยมอนสเตอร์ตีไม่ได้ จึงตีมันไม่ได้เหมือนกัน
    if (this.isSafe(fighter)) return false;
    // hp 0 แต่ยังอยู่ในรายการ = เพิ่งตายใน tick นี้ ยังนับส่วนแบ่งให้
    if (!monster.hittable && monster.hp > 0) return false;
    const { kind, amount } = rollHit(fighter.stats, monster.stats, { multiplier, random: this.random });
    fighter.lastCombatAt = now;
    const dealt = Math.min(monster.hp, amount);
    monster.hp -= dealt;
    fighter.drain(dealt, area, now);
    monster.damageBy.set(fighter.accountId, (monster.damageBy.get(fighter.accountId) ?? 0) + amount);
    monster.provoke(fighter);
    this.callHelp(monster, fighter);
    this.events.push({ t: "hit", from: fighter.id, to: monster.id, kind, amount });
    return kind !== "dodge";
  }

  private callHelp(monster: Monster, against: Fighter): void {
    const { pack } = monster.def;
    if (!pack || monster.calledHelp) return;
    monster.calledHelp = true;
    for (const other of this.monsters.values()) {
      if (other.kind !== monster.kind || other.busy || !other.hittable || distance(other, monster) > pack) continue;
      other.calledHelp = true;
      other.provoke(against);
    }
  }

  private kill(monster: Monster, now: number, fighters: Fighter[]): void {
    this.monsters.delete(monster.id);
    this.respawns.push({ at: now + RESPAWN_MS, area: monster.area });
    this.events.push({ t: "die", id: monster.id });
    for (const fighter of fighters) {
      if ((monster.damageBy.get(fighter.accountId) ?? 0) < monster.stats.hp * REWARD_SHARE) continue;
      const gold = goldForKill(monster.level);
      const item = rollDrop(monster.level, fighter.job, this.random, randomUUID);
      fighter.bag.earn(gold);
      const xp = fighter.level < MAX_LEVEL ? xpForKill(monster.level) : 0;
      fighter.loot.push({ gold, xp, at: { x: monster.x, y: monster.y }, item, sold: item && fighter.bag.add(item).sold });
      if (fighter.gainXp(xp)) this.events.push({ t: "level", id: fighter.id, level: fighter.level });
    }
  }

  private strike(monster: Monster, target: Fighter, now: number): void {
    // ตัวอื่นอาจฆ่าไปแล้วใน tick นี้
    if (target.dead) return;
    const { kind, amount } = rollHit(monster.stats, target.stats, { multiplier: 1, reduction: target.guarding ? GUARD.reduction : 0, random: this.random });
    this.events.push({ t: "hit", from: monster.id, to: target.id, kind, amount });
    if (kind !== "dodge" && monster.def.wounds) target.wound(now);
    if (target.hurt(amount, now)) this.events.push({ t: "die", id: target.id });
  }

  /** ดันตัวที่ซ้อนกันออกจากกัน */
  private separate(): void {
    const all = [...this.monsters.values()];
    all.forEach((a, i) => {
      for (const b of all.slice(i + 1)) {
        const min = (a.def.radius + b.def.radius) * 0.7;
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const away = Math.hypot(dx, dy);
        if (away >= min) continue;
        const push = Math.min((min - away) / 2, 1.5);
        // ทับกันสนิทไม่มีทิศ จึงแยกกันตามลำดับ
        const angle = away > 0.01 ? Math.atan2(dy, dx) : i;
        Object.assign(a, slide(this.ground.blocked, a, -Math.cos(angle) * push, -Math.sin(angle) * push));
        Object.assign(b, slide(this.ground.blocked, b, Math.cos(angle) * push, Math.sin(angle) * push));
      }
    });
  }
}
