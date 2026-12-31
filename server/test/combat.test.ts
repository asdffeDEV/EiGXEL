import { type FxEvent, type GameMap, LEASH, MONSTERS, TILE, ZONES, buildMap, distance, isBlocked, playerStats, xpForKill } from "@mmo/shared";
import { describe, expect, it } from "vitest";
import { FieldCombat } from "../src/combat/FieldCombat.ts";
import { Fighter } from "../src/combat/Fighter.ts";

const TICK = 50;
/** ทุ่งโล่งล้วน มอนสเตอร์หนึ่งชนิดตามที่ขอ */
const arena = (spawns: GameMap["spawns"], safe?: GameMap["safe"]) => buildMap({
  id: "field", name: "ลานทดสอบ", theme: "x", rows: Array.from({ length: 60 }, () => ".".repeat(60)),
  objects: [], lights: [], gates: [], spawn: { x: 480, y: 480 }, spawns, safe,
});
const spawn = (kind: keyof typeof MONSTERS, level: number, count = 1): GameMap["spawns"] => [{ kind, level: [level, level], count, x: 29, y: 29, w: 2, h: 2 }];

function setup(map: GameMap, random = () => 0.5) {
  const combat = new FieldCombat(map, { random });
  let now = 1_000_000;
  const fighters: Fighter[] = [];
  const events: FxEvent[] = [];
  return {
    combat, fighters, events,
    get now() { return now; },
    get monster() { return [...combat.monsters.values()][0]!; },
    add(id: string, x: number, y: number, level = 5) {
      const fighter = new Fighter({ id, accountId: `acc-${id}`, x, y, level, xp: 0, hp: null, mana: null });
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
const facingTo = (f: Fighter, target: { x: number; y: number }) => { f.angle = Math.atan2(target.y - f.y, target.x - f.x); };
const hitsOn = (events: FxEvent[], id: string) => events.filter((e) => e.t === "hit" && e.to === id);

describe("มอนสเตอร์", () => {
  it("สไลม์ไม่ยุ่งจนโดนตี แล้วไล่ตีกลับ", () => {
    const game = setup(arena(spawn("slime", 1)));
    const me = game.add("a", game.monster.x + 20, game.monster.y);
    expect(hitsOn(game.run(5000), "a")).toEqual([]);
    me.attacking = true;
    game.run(TICK, () => facingTo(me, game.monster));
    me.attacking = false;
    expect(hitsOn(game.run(5000), "a").length).toBeGreaterThanOrEqual(2);
  });

  it("หมาป่าไล่เมื่อเข้าระยะ 80 แต่ไม่สนใจคนที่อยู่ไกลกว่า", () => {
    const far = setup(arena(spawn("wolf", 4)));
    // หมาป่าเดินเล่นได้ในพื้นที่เกิด 2x2 ช่อง จึงเผื่อระยะไว้
    far.add("a", 480 + 80 + 32, 480);
    expect(hitsOn(far.run(6000), "a")).toEqual([]);
    const near = setup(arena(spawn("wolf", 4)));
    near.add("a", near.monster.x + 70, near.monster.y);
    expect(hitsOn(near.run(6000), "a").length).toBeGreaterThan(0);
  });

  it("เดินออกจากระยะระหว่างง้างแล้วไม่โดน", () => {
    const game = setup(arena(spawn("wolf", 4)));
    const me = game.add("a", game.monster.x + 15, game.monster.y);
    for (let i = 0; i < 100 && game.monster.pose !== "attack"; i++) game.run(TICK);
    expect(game.monster.pose).toBe("attack");
    me.x += 40;
    expect(hitsOn(game.run(MONSTERS.wolf.windupMs + TICK), "a")).toEqual([]);
  });

  it("ลากเกินระยะ มอนสเตอร์กลับจุดเกิด ฟื้นเต็ม ตีไม่เข้า และล้างยอดดาเมจ", () => {
    const game = setup(arena(spawn("wolf", 4)));
    const { monster } = game;
    const home = { ...monster.home };
    const me = game.add("a", monster.x + 20, monster.y, 1);
    me.attacking = true;
    game.run(TICK, () => facingTo(me, monster));
    me.attacking = false;
    expect(monster.hp).toBeLessThan(monster.stats.hp);
    let farthest = 0;
    for (let i = 0; i < 400 && monster.pose !== "return"; i++) {
      game.run(TICK, () => { me.x += 3; me.hp = me.stats.hp; });
      farthest = Math.max(farthest, distance(monster, home));
    }
    expect(monster.pose).toBe("return");
    expect(farthest).toBeLessThan(LEASH + 10);
    expect(monster.hp).toBe(monster.stats.hp);
    expect(monster.damageBy.size).toBe(0);
    [me.x, me.y, me.attacking] = [monster.x + 5, monster.y, true];
    game.run(TICK, () => facingTo(me, monster));
    expect(monster.hp).toBe(monster.stats.hp);
    me.attacking = false;
    me.x = 0;
    game.run(8000);
    expect(distance(monster, home)).toBeLessThan(TILE * 3);
    expect(monster.pose).toBe("walk");
  });

  it("ในทุ่งจริง 60 วินาที มอนสเตอร์ไม่ทะลุกำแพง ไม่เข้าเขตปลอดภัย และไม่ค้างไกลบ้าน", () => {
    const map = ZONES.field;
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const game = setup(map, random);
    expect(game.combat.monsters.size).toBe(34);
    // ผู้เล่นอมตะวิ่งวนทั่วแผนที่เพื่อลากมอนสเตอร์ รวมถึงหนีเข้าเขตปลอดภัย
    const spots = [...map.spawns.map((s) => ({ x: (s.x + s.w / 2) * TILE, y: (s.y + s.h / 2) * TILE })), map.spawn];
    const runners = spots.map((spot, i) => Object.assign(game.add(`r${i}`, spot.x, spot.y), { i }));
    for (let second = 0; second < 60; second++) {
      game.run(1000, () => {
        for (const r of runners) {
          r.hp = r.stats.hp;
          const goal = second % 20 < 10 ? spots[(r.i + 1) % spots.length]! : map.spawn;
          const d = distance(r, goal);
          if (d > 4) { r.x += ((goal.x - r.x) / d) * 4; r.y += ((goal.y - r.y) / d) * 4; }
        }
        for (const m of game.combat.monsters.values()) {
          if (isBlocked(map, m.x, m.y)) throw new Error(`${m.kind} อยู่ในกำแพง ${m.x},${m.y}`);
          if (distance(m, map.safe!) < map.safe!.radius) throw new Error(`${m.kind} อยู่ในเขตปลอดภัย`);
          if (distance(m, m.home) > LEASH + 40) throw new Error(`${m.kind} ไกลบ้านเกินไป`);
        }
      });
    }
    for (const r of runners) Object.assign(r, map.spawn);
    game.run(15_000);
    for (const m of game.combat.monsters.values()) expect(m.pose, `${m.kind} ${m.x},${m.y}`).toBe("walk");
  });

  it("ต้นไม้ขวางตรงหน้า หมาป่าอ้อมมาถึงได้", () => {
    const map = arena(spawn("wolf", 4));
    for (const [x, y] of [[32, 29], [32, 30]] as const) map.solid[y * map.width + x] = true;
    const game = setup(map);
    Object.assign(game.monster, { x: 30.5 * TILE, y: 29.5 * TILE });
    game.add("a", 34 * TILE, 29.5 * TILE);
    expect(hitsOn(game.run(8000), "a").length).toBeGreaterThan(0);
  });

  it("ไม่ยืนซ้อนกันเป็นตัวเดียว", () => {
    const game = setup(arena(spawn("wolf", 4, 3)));
    const me = game.add("a", 480, 500);
    game.run(6000, () => { me.hp = me.stats.hp; });
    const all = [...game.combat.monsters.values()];
    for (const a of all) for (const b of all) if (a !== b) expect(distance(a, b)).toBeGreaterThan(6);
  });

  it("ตายแล้วเกิดใหม่เป็นตัวใหม่ใน 10 วินาที", () => {
    const game = setup(arena(spawn("slime", 1)));
    const { monster } = game;
    const me = game.add("a", monster.x + 15, monster.y, 10);
    me.attacking = true;
    const events = game.run(3000, () => facingTo(me, monster));
    expect(events.filter((e) => e.t === "die")).toEqual([{ t: "die", id: monster.id }]);
    expect(game.combat.monsters.size).toBe(0);
    me.attacking = false;
    game.run(6000);
    expect(game.combat.monsters.size).toBe(0);
    game.run(4000);
    expect(game.monster.id).not.toBe(monster.id);
    expect(game.monster.hp).toBe(game.monster.stats.hp);
  });
});

describe("ผู้เล่น", () => {
  it("กดฟันค้าง 2 วินาทีได้ฟัน 4 ครั้ง ปล่อยแล้วกดรัวก็ไม่เร็วขึ้น", () => {
    const swings = (events: FxEvent[]) => events.filter((e) => e.t === "swing").length;
    const held = setup(arena([]));
    held.add("a", 100, 100).attacking = true;
    expect(swings(held.run(2000))).toBe(4);
    const mashed = setup(arena([]));
    const me = mashed.add("a", 100, 100);
    expect(swings(mashed.run(2000, () => { me.attacking = !me.attacking; }))).toBeLessThanOrEqual(4);
  });

  it("ฟันโดนเฉพาะตัวที่อยู่ในมุมและระยะ", () => {
    const game = setup(arena(spawn("slime", 3)));
    const me = game.add("a", game.monster.x + 20, game.monster.y);
    me.attacking = true;
    me.angle = 0;
    expect(hitsOn(game.run(TICK), game.monster.id)).toEqual([]);
    me.angle = Math.PI;
    expect(hitsOn(game.run(500), game.monster.id)).toHaveLength(1);
  });

  it("ทำดาเมจ 10% ขึ้นไปได้ EXP เต็มทุกคน ต่ำกว่านั้นไม่ได้", () => {
    const game = setup(arena(spawn("goblin", 8)));
    const { monster } = game;
    const [a, b, c] = ["a", "b", "c"].map((id) => game.add(id, monster.x, monster.y + 20, 5));
    monster.damageBy.set(a!.accountId, monster.stats.hp * 0.8).set(b!.accountId, monster.stats.hp * 0.1).set(c!.accountId, monster.stats.hp * 0.09);
    monster.hp = 1;
    a!.attacking = true;
    game.run(TICK, () => facingTo(a!, monster));
    expect([a!.xp, b!.xp, c!.xp]).toEqual([xpForKill(8), xpForKill(8), 0]);
  });

  it("สองคนฟันตัวสุดท้ายพร้อมกันใน tick เดียว ได้ EXP คนละครั้ง และ HP ไม่ติดลบ", () => {
    const game = setup(arena(spawn("slime", 1)));
    const { monster } = game;
    const pair = ["a", "b"].map((id) => game.add(id, monster.x + 10, monster.y, 5));
    monster.hp = 1;
    for (const f of pair) f.attacking = true;
    const events = game.run(TICK * 2, () => { for (const f of pair) facingTo(f, monster); });
    expect(pair.map((f) => f.xp)).toEqual([xpForKill(1), xpForKill(1)]);
    expect(monster.hp).toBe(0);
    expect(events.filter((e) => e.t === "die")).toHaveLength(1);
  });

  it("อัปเลเวลแล้ว HP และมานาเต็มตามค่าใหม่", () => {
    const game = setup(arena(spawn("slime", 1)));
    const me = game.add("a", game.monster.x + 10, game.monster.y, 1);
    Object.assign(me, { xp: 59, hp: 5, mana: 0, attacking: true });
    game.monster.hp = 1;
    const events = game.run(TICK, () => facingTo(me, game.monster));
    expect(me).toMatchObject({ level: 2, xp: 9, hp: playerStats(2).hp, mana: playerStats(2).mana });
    expect(events).toContainEqual({ t: "level", id: "a", level: 2 });
  });

  it("ตายแล้ว HP เป็น 0 พอดี ฟันไม่ได้ และมอนสเตอร์เลิกยุ่ง", () => {
    const game = setup(arena(spawn("wolf", 6, 3)));
    const me = game.add("a", 480, 490, 1);
    me.hp = 3;
    const events = game.run(6000);
    expect(events.filter((e) => e.t === "die")).toEqual([{ t: "die", id: "a" }]);
    expect(me).toMatchObject({ hp: 0, dead: true });
    me.attacking = true;
    expect(game.run(3000).filter((e) => e.t !== "level")).toEqual([]);
  });

  it("คนที่เน็ตหลุดไม่ถูกตี และมอนสเตอร์เลิกไล่", () => {
    const game = setup(arena(spawn("wolf", 6)));
    const me = game.add("a", game.monster.x + 15, game.monster.y);
    for (let i = 0; i < 100 && game.monster.pose !== "attack"; i++) game.run(TICK);
    me.online = false;
    expect(hitsOn(game.run(5000), "a")).toEqual([]);
  });

  it("HP ฟื้นหลังไม่สู้ 5 วินาที และมานาฟื้นตลอด ไม่เกินค่าสูงสุด", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 5);
    Object.assign(me, { hp: 100, mana: 0, lastCombatAt: game.now });
    game.run(4900);
    expect(me.hp).toBe(100);
    expect(me.mana).toBeCloseTo(19.6, 1);
    game.run(1100);
    expect(me.hp).toBeGreaterThan(105);
    game.run(60_000);
    expect(me).toMatchObject({ hp: me.stats.hp, mana: me.stats.mana });
  });
});
