import { type FxEvent, type GameMap, type Item, LEASH, MAX_LEVEL, MONSTERS, TILE, ZONES, buildMap, distance, isBlocked, playerStats, WOUND, xpForKill } from "@mmo/shared";
import { describe, expect, it } from "vitest";
import { Bag } from "../src/characters/Bag.ts";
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
    add(id: string, x: number, y: number, level = 5, bag?: Bag) {
      const fighter = new Fighter({ id, accountId: `acc-${id}`, x, y, level, xp: 0, hp: null, mana: null }, bag);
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

  it("สู้อยู่ HP ฟื้น 0.5% ต่อวินาที พัก 5 วินาทีแล้วเป็น 4.5% มานาฟื้นตลอด และไม่เกินค่าสูงสุด", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 5);
    Object.assign(me, { hp: 100, mana: 0, lastCombatAt: game.now });
    game.run(5000);
    expect(me.hp).toBeCloseTo(105, 5);
    expect(me.mana).toBeCloseTo(20, 1);
    game.run(1000);
    expect(me.hp).toBeCloseTo(114, 5);
    game.run(60_000);
    expect(me).toMatchObject({ hp: me.stats.hp, mana: me.stats.mana });
  });
});

describe("ของและการฟื้นฟู", () => {
  const worn = (slot: Item["slot"], stats: Item["stats"]): Item => ({ id: slot, slot, level: 5, rarity: "good", stats, on: true });
  const bagWith = (...items: Item[]) => new Bag({ gold: 0, potions: 3, items }, () => "x");
  const fight = (fighter: Fighter, now: number) => { fighter.lastCombatAt = now; };

  it("ของที่ใส่เพิ่มค่าพลัง และยังอยู่หลังอัปเลเวล", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 1, bagWith(worn("weapon", { atk: 8 }), worn("armor", { hp: 40, def: 6 })));
    expect(me.stats).toMatchObject({ atk: playerStats(1).atk + 8, hp: playerStats(1).hp + 40 });
    expect(me.hp).toBe(me.stats.hp);
    expect(me.gainXp(60)).toBe(true);
    expect(me.stats).toMatchObject({ atk: playerStats(2).atk + 8, hp: playerStats(2).hp + 40 });
    expect(me.hp).toBe(playerStats(2).hp + 40);
  });

  it("ถอดใส่เกราะซ้ำ 10 ครั้ง HP ไม่เพิ่ม และไม่เกินค่าสูงสุดใหม่", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 1, bagWith(worn("armor", { hp: 40 })));
    me.bag.unequip("armor");
    me.refreshStats();
    expect(me.hp).toBe(playerStats(1).hp);
    me.hp = 50;
    for (let i = 0; i < 10; i++) {
      me.bag.equip("armor"); me.refreshStats();
      me.bag.unequip("armor"); me.refreshStats();
    }
    expect(me.hp).toBe(50);
  });

  it("ยาฟื้น 40% ติดคูลดาวน์ 15 วินาที HP เต็มหรือตายไม่เสียขวด", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 5, bagWith());
    expect(me.drinkPotion(game.now)).toBe(false);
    me.hp = 10;
    expect(me.drinkPotion(game.now)).toBe(true);
    expect(me.hp).toBe(90);
    expect([me.drinkPotion(game.now + 14_999), me.drinkPotion(game.now + 15_000)]).toEqual([false, true]);
    me.dead = true;
    me.hp = 0;
    expect(me.drinkPotion(game.now + 99_000)).toBe(false);
    expect([me.bag.potions, me.hp]).toEqual([1, 0]);
  });

  it("ดูดเลือดฟื้นตามดาเมจที่ทำได้จริง ไม่นับส่วนเกิน", () => {
    const game = setup(arena(spawn("goblin", 8)));
    const me = game.add("a", game.monster.x + 15, game.monster.y, 5, bagWith(worn("weapon", { lifesteal: 1, hpRegen: -0.005 })));
    me.hp = 50;
    me.attacking = true;
    fight(me, game.now);
    game.monster.hp = 7;
    game.run(TICK, () => facingTo(me, game.monster));
    expect(me.hp).toBe(57);
  });

  it("ดูดเลือดไม่เกิน 25% ของ HP สูงสุดต่อวินาที และฟันกว้างดูดครึ่งเดียว", () => {
    const hit = (lifesteal: number, cleave: boolean) => {
      const game = setup(arena(spawn("goblin", 8)));
      const me = game.add("a", game.monster.x + 15, game.monster.y, 5, bagWith(worn("weapon", { lifesteal, hpRegen: -0.005 })));
      const before = (me.hp = 50);
      fight(me, game.now);
      facingTo(me, game.monster);
      if (cleave) me.castSkill(1, me.angle, game.now); else me.attacking = true;
      const events = game.run(TICK);
      const dealt = events.flatMap((e) => (e.t === "hit" && e.to === game.monster.id ? [e.amount] : [])).reduce((a, b) => a + b, 0);
      return { healed: me.hp - before, dealt, cap: me.stats.hp / 4 };
    };
    const [normal, wide, huge] = [hit(1, false), hit(1, true), hit(50, false)];
    expect(normal.healed).toBeCloseTo(normal.dealt, 5);
    expect(wide.healed).toBeCloseTo(wide.dealt / 2, 5);
    expect(huge.healed).toBeCloseTo(huge.cap, 5);
  });

  it("แผลฉกรรจ์ลดฟื้นฟู พัก ดูดเลือด และยาลง 40% ครบ 3 วินาทีแล้วเต็ม โดนซ้ำต่อเวลาแต่ไม่ซ้อน", () => {
    const game = setup(arena([]));
    const me = game.add("a", 100, 100, 5, bagWith());
    const gain = (ms: number, each = () => {}) => { me.hp = 50; game.run(ms, each); return me.hp - 50; };
    expect(gain(1000, () => fight(me, game.now))).toBeCloseTo(1, 5);
    me.wound(game.now);
    me.wound(game.now);
    expect(gain(1000, () => fight(me, game.now))).toBeCloseTo(0.6, 5);
    expect(me.wounded).toBe(true);
    me.lastCombatAt = 0;
    expect(gain(1000)).toBeCloseTo(9 * 0.6, 5);
    me.wound(game.now);
    me.hp = 50;
    me.drinkPotion(game.now);
    expect(me.hp).toBeCloseTo(50 + 80 * 0.6, 5);
    game.run(WOUND.ms);
    expect(me.wounded).toBe(false);
    expect(gain(1000)).toBeCloseTo(9, 5);
  });

  it("ก็อบลินตีโดนติดแผลฉกรรจ์ หลบได้ไม่ติด สไลม์กับหมาป่าไม่ทำให้ติด", () => {
    const after = (kind: "slime" | "wolf" | "goblin", dodge: boolean) => {
      let dodging = false;
      const game = setup(arena(spawn(kind, MONSTERS[kind].levels[0])), () => (dodging ? 0 : 0.5));
      const me = game.add("a", game.monster.x + 15, game.monster.y);
      game.monster.provoke(me);
      dodging = dodge;
      let wounded = false;
      const events = game.run(5000, () => { me.hp = me.stats.hp; wounded ||= me.wounded; });
      expect(hitsOn(events, "a").length).toBeGreaterThan(0);
      return wounded;
    };
    expect([after("goblin", false), after("goblin", true), after("wolf", false), after("slime", false)]).toEqual([true, false, false, false]);
  });

  it("ยอดฟื้นที่แสดงคือยอดจริงหลังหักแผล รวมเศษจนครบ 1 และไม่รวมฟื้นฟูตามเวลา", () => {
    const me = setup(arena([])).add("a", 100, 100, 5, bagWith(worn("weapon", { lifesteal: 0.03 })));
    me.hp = 50;
    expect([1, 2, 3, 4].map(() => { me.drain(10, false, 1000); return me.takeHealed(); })).toEqual([0, 0, 0, 1]);
    me.update(1000);
    expect(me.takeHealed()).toBe(0);
    me.wound(1000);
    me.drinkPotion(1000);
    expect(me.takeHealed()).toBe(48);
    me.hp = me.stats.hp - 5;
    me.drinkPotion(99_000);
    expect(me.takeHealed()).toBe(5);
    me.drain(100, false, 99_000);
    expect(me.takeHealed()).toBe(0);
  });

  it("อัปเลเวลขณะติดแผลฉกรรจ์ยังได้ HP เต็ม", () => {
    const me = setup(arena([])).add("a", 100, 100, 1);
    me.hp = 5;
    me.wound(1000);
    me.gainXp(60);
    expect(me.hp).toBe(playerStats(2).hp);
  });

  it("ความเร็วโจมตีที่เพิ่มทีละน้อยมีผลจริง แม้รอบฟันไม่ลงตัวกับ tick", () => {
    const swings = (attackSpeed: number) => {
      const game = setup(arena([]));
      game.add("a", 100, 100, 5, bagWith(worn("weapon", { attackSpeed }))).attacking = true;
      return game.run(30_000).filter((e) => e.t === "swing").length;
    };
    expect(swings(0)).toBe(60);
    expect(Math.abs(swings(0.1) - 66)).toBeLessThanOrEqual(1);
    expect(Math.abs(swings(1) - 120)).toBeLessThanOrEqual(1);
  });
});

describe("รางวัล", () => {
  it("สองคนช่วยกันฆ่าได้ทองทั้งคู่และสุ่มของแยกกัน คนที่ตีไม่ถึง 10% ไม่ได้", () => {
    const rolls = { on: false, count: 0 };
    // หลังมอนสเตอร์ตาย คนแรกสุ่มได้ของ คนที่สองไม่ได้
    const game = setup(arena(spawn("goblin", 8)), () => (rolls.on && rolls.count++ === 0 ? 0.01 : 0.5));
    const { monster } = game;
    const [a, b, c] = ["a", "b", "c"].map((id) => game.add(id, monster.x, monster.y + 200, 5));
    monster.damageBy.set(a!.accountId, monster.stats.hp * 0.8).set(b!.accountId, monster.stats.hp * 0.1).set(c!.accountId, monster.stats.hp * 0.09);
    monster.hp = 0;
    rolls.on = true;
    game.run(TICK);
    expect([a, b, c].map((f) => f!.bag.gold)).toEqual([8, 8, 0]);
    expect([a, b, c].map((f) => f!.bag.items.length)).toEqual([1, 0, 0]);
    const shared = { gold: 8, xp: xpForKill(8), at: { x: monster.x, y: monster.y } };
    expect(a!.loot).toEqual([{ ...shared, item: a!.bag.items[0] }]);
    expect([b!.loot, c!.loot]).toEqual([[shared], []]);
  });

  it("เลเวลเต็มแล้วไม่บอกว่าได้ EXP", () => {
    const game = setup(arena(spawn("slime", 1)));
    const { monster } = game;
    const me = game.add("a", monster.x, monster.y + 200, MAX_LEVEL);
    monster.damageBy.set(me.accountId, 99);
    monster.hp = 0;
    game.run(TICK);
    expect(me.loot).toMatchObject([{ gold: 1, xp: 0 }]);
  });
});

describe("ฝูง", () => {
  /** ตัวแรกอยู่ที่เดิม ตัวอื่นห่างจากตัวแรกตามที่ขอ ผู้เล่นอยู่นอกระยะเห็นแต่ตีตัวแรกโดน */
  const pack = (kind: "slime" | "wolf" | "goblin", ...away: number[]) => {
    const game = setup(arena(spawn(kind, MONSTERS[kind].levels[0], away.length + 1)));
    const all = [...game.combat.monsters.values()];
    all.slice(1).forEach((m, i) => { m.x = all[0]!.x + away[i]!; m.y = all[0]!.y; });
    const me = game.add("a", all[0]!.x - 20, all[0]!.y);
    me.online = false;
    return { game, all, me };
  };
  const awake = (kind: "slime" | "wolf" | "goblin", ...away: number[]) => {
    const { game, all, me } = pack(kind, ...away);
    me.online = me.attacking = true;
    // ปลายทางเดียวคือการตี ไม่ใช่การมองเห็น
    const aggro = MONSTERS[kind].aggro;
    MONSTERS[kind].aggro = 0;
    try { game.run(TICK, () => facingTo(me, all[0]!)); } finally { MONSTERS[kind].aggro = aggro; }
    return all.map((m) => m.busy);
  };

  it("ตีหมาป่าหรือก็อบลินแล้วพวกเดียวกันในระยะ 90 มาช่วย ไกลกว่านั้นไม่มา สไลม์ไม่ช่วยกัน", () => {
    expect(awake("wolf", 80, 110)).toEqual([true, true, false]);
    expect(awake("goblin", 80, 110)).toEqual([true, true, false]);
    expect(awake("slime", 30)).toEqual([true, false]);
  });

  it("ตัวที่มาช่วยไม่เรียกต่อ จึงไม่ลากมาทั้งทุ่ง", () => {
    const { game, all, me } = pack("wolf", 80, 160);
    all[1]!.provoke(me);
    all[1]!.calledHelp = true;
    Object.assign(me, { x: all[1]!.x - 15, y: all[1]!.y, online: true, attacking: true });
    const aggro = MONSTERS.wolf.aggro;
    MONSTERS.wolf.aggro = 0;
    try { game.run(TICK, () => facingTo(me, all[1]!)); } finally { MONSTERS.wolf.aggro = aggro; }
    expect(all[2]!.busy).toBe(false);
  });
});
