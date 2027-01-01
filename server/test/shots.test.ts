import { type FxEvent, type GameMap, ICE, type Job, MONSTERS, RAIN, SHOTS, STILL_MS, TILE, distance } from "@mmo/shared";
import { describe, expect, it } from "vitest";
import type { Monster } from "../src/combat/Monster.ts";
import type { Fighter } from "../src/combat/Fighter.ts";
import { TICK, arena, hitsOn, setup, spawn } from "./arena.ts";

type Game = ReturnType<typeof setup>;
/** ตรึงมอนสเตอร์ไว้ตามจุดที่ขอ ไม่ให้เดินเอง */
function pin(game: Game, ...spots: { x: number; y: number }[]): Monster[] {
  const monsters = [...game.combat.monsters.values()];
  monsters.forEach((monster, i) => Object.assign(monster, spots[i]!, { home: { ...spots[i]! }, think: () => {} }));
  return monsters;
}
const start = (job: Job, count = 1, { kind = "slime" as keyof typeof MONSTERS, level = 10, safe = undefined as GameMap["safe"], rows = undefined as string[] | undefined } = {}) => {
  const game = setup(arena(spawn(kind, 3, count), safe, rows));
  return { game, me: game.add("a", 300, 480, level, undefined, job) };
};
const of = (events: FxEvent[], t: FxEvent["t"]) => events.filter((e) => e.t === t);
const dealt = (events: FxEvent[]) => events.filter((e) => e.t === "hit" && e.from === "a");
const shoot = (game: Game, me: Fighter) => { me.angle = 0; me.attacking = true; const events = game.run(TICK); me.attacking = false; return events; };

describe("ยิงธรรมดา", () => {
  it.each(["archer", "mage"] as const)("%s โดนตัวแรกตัวเดียวหลังกระสุนเดินทางถึง", (job) => {
    const { game, me } = start(job, 2);
    const [near, far] = pin(game, { x: 400, y: 480 }, { x: 425, y: 480 });
    const first = shoot(game, me);
    expect(of(first, "shot")).toEqual([{ t: "shot", id: expect.any(Number), from: "a", kind: job === "mage" ? "bolt" : "arrow", x: 300, y: 480, angle: 0 }]);
    expect(dealt(first)).toEqual([]);
    const later = game.run(450);
    expect(hitsOn(later, near!.id)).toHaveLength(1);
    expect(hitsOn(later, far!.id)).toEqual([]);
    expect(of(later, "shotEnd")).toHaveLength(1);
    expect(near!.busy).toBe(true);
  });

  it("ไม่โดนใครก็จบที่สุดระยะ", () => {
    const { game, me } = start("archer");
    pin(game, { x: 300 + SHOTS.arrow.range + 30, y: 480 });
    shoot(game, me);
    const events = game.run(1000);
    expect(dealt(events)).toEqual([]);
    const [end] = of(events, "shotEnd") as Extract<FxEvent, { t: "shotEnd" }>[];
    expect(end!.x).toBeCloseTo(300 + SHOTS.arrow.range, 3);
  });

  it("เดินอยู่ยิงไม่ออก หยุดครบเวลาแล้วจึงยิง ส่วนนักดาบเดินฟันได้", () => {
    const { game, me } = start("archer");
    pin(game, { x: 400, y: 480 });
    me.angle = 0;
    me.attacking = true;
    const walk = () => me.step(arena([]), { dx: 0, dy: 1 }, game.now);
    expect(of(game.run(1000, walk), "shot")).toEqual([]);
    expect(of(game.run(STILL_MS - TICK), "shot")).toEqual([]);
    expect(of(game.run(TICK), "shot")).toHaveLength(1);
    const sword = start("sword");
    sword.me.attacking = true;
    expect(of(sword.game.run(1000, () => sword.me.step(arena([]), { dx: 0, dy: 1 }, sword.game.now)), "swing").length).toBeGreaterThanOrEqual(2);
  });

  it("ยิงตามรอบของอาชีพ", () => {
    for (const [job, shots] of [["archer", 10], ["mage", 8]] as const) {
      const { game, me } = start(job);
      pin(game, { x: 900, y: 900 });
      me.attacking = true;
      expect(of(game.run(6000), "shot").length, job).toBe(shots);
    }
  });

  it("ต้นไม้บัง น้ำไม่บัง", () => {
    for (const [tile, hits] of [["F", 0], ["~", 1]] as const) {
      const rows = Array.from({ length: 60 }, () => ".".repeat(21) + tile + ".".repeat(38));
      const { game, me } = start("archer", 1, { rows });
      pin(game, { x: 400, y: 480 });
      shoot(game, me);
      const events = game.run(600);
      expect(dealt(events), tile).toHaveLength(hits);
      if (tile === "F") expect((of(events, "shotEnd")[0] as { x: number }).x).toBeLessThan(21 * TILE + 5);
    }
  });

  it("ยิงหมาป่าแล้วฝูงเข้ามาช่วย", () => {
    const { game, me } = start("archer", 2, { kind: "wolf" });
    const [first, second] = pin(game, { x: 400, y: 480 }, { x: 440, y: 520 });
    shoot(game, me);
    game.run(450);
    expect([first!.busy, second!.busy]).toEqual([true, true]);
  });
});

describe("สกิล", () => {
  const cast = (game: Game, me: Fighter, slot: 1 | 3, angle = 0) => { me.castSkill(slot, angle, game.now); return game.run(TICK); };

  it("ยิงทะลุโดนทุกตัวในแนวตัวละครั้ง ตัวนอกแนวไม่โดน", () => {
    const { game, me } = start("archer", 3);
    const [a, b, off] = pin(game, { x: 380, y: 480 }, { x: 460, y: 480 }, { x: 420, y: 520 });
    const events = [...cast(game, me, 1), ...game.run(700)];
    expect([a, b, off].map((m) => hitsOn(events, m!.id).length)).toEqual([1, 1, 0]);
    expect(of(events, "swing")).toEqual([{ t: "swing", id: "a", angle: 0, skill: 1 }]);
  });

  it("ลูกไฟระเบิดโดนทุกตัวรอบจุดที่โดน และระเบิดที่สุดระยะแม้ไม่โดนใคร", () => {
    const { game, me } = start("mage", 3);
    const [a, b, off] = pin(game, { x: 400, y: 480 }, { x: 410, y: 505 }, { x: 400, y: 560 });
    const events = [...cast(game, me, 1), ...game.run(900)];
    expect([a, b, off].map((m) => hitsOn(events, m!.id).length)).toEqual([1, 1, 0]);
    expect(of(events, "shotEnd")).toEqual([expect.objectContaining({ burst: SHOTS.fireball.burst })]);
    const empty = start("mage", 2);
    const [edge] = pin(empty.game, { x: 300 + SHOTS.fireball.range, y: 480 + 30 }, { x: 900, y: 900 });
    expect(hitsOn([...cast(empty.game, empty.me, 1), ...empty.game.run(900)], edge!.id)).toHaveLength(1);
  });

  it("สกิลใช้ตอนเดินได้", () => {
    const { game, me } = start("mage");
    pin(game, { x: 400, y: 480 });
    me.castSkill(1, 0, game.now);
    expect(of(game.run(TICK, () => me.step(arena([]), { dx: 0, dy: 1 }, game.now)), "shot")).toHaveLength(1);
  });

  it("ฝนธนูลงที่มอนสเตอร์ใกล้สุดด้านหน้า 5 ระลอก ตัวด้านหลังไม่นับ", () => {
    const { game, me } = start("archer", 2, { kind: "goblin" });
    const [front, back] = pin(game, { x: 400, y: 500 }, { x: 270, y: 480 });
    front!.hp = back!.hp = 1e6;
    const events = [...cast(game, me, 3), ...game.run(RAIN.waves * RAIN.everyMs + 500)];
    expect(of(events, "area")).toEqual([{ t: "area", kind: "rain", x: 400, y: 500, radius: RAIN.radius, ms: RAIN.waves * RAIN.everyMs }]);
    expect(hitsOn(events, front!.id)).toHaveLength(RAIN.waves);
    expect(hitsOn(events, back!.id)).toEqual([]);
  });

  it("ฝนธนูไม่มีเป้าลงห่างไปด้านหน้า", () => {
    const { game, me } = start("archer");
    pin(game, { x: 900, y: 900 });
    expect(of(cast(game, me, 3), "area")[0]).toMatchObject({ x: 300 + RAIN.ahead, y: 480 });
  });

  it("วงน้ำแข็งทำให้เดินได้ครึ่งเดียว 3 วินาที โดนซ้ำเริ่มนับใหม่ไม่ซ้อน", () => {
    const moved = (slowTimes: number, after = 0) => {
      const { game } = start("sword", 1, { kind: "wolf" });
      const { monster } = game;
      for (let i = 0; i < slowTimes; i++) monster.slow(game.now + ICE.ms);
      monster.provoke(game.fighters[0]!);
      game.run(after);
      const from = { x: monster.x, y: monster.y };
      game.run(500);
      return distance(from, monster);
    };
    const full = moved(0);
    expect(full).toBeGreaterThan(15);
    expect(moved(1)).toBeCloseTo(full / 2, 0);
    expect(moved(2)).toBeCloseTo(full / 2, 0);
    const { game, me } = start("mage", 2);
    const [near, far] = pin(game, { x: 300 + ICE.radius, y: 480 }, { x: 300 + ICE.radius + 40, y: 480 });
    const events = cast(game, me, 3);
    expect(of(events, "area")).toEqual([{ t: "area", kind: "ice", x: 300, y: 480, radius: ICE.radius, ms: ICE.ms }]);
    expect([near, far].map((m) => [hitsOn(events, m!.id).length, m!.slowed(game.now)])).toEqual([[1, true], [0, false]]);
    expect([near!.slowed(game.now + ICE.ms - 1), near!.slowed(game.now + ICE.ms)]).toEqual([true, false]);
    expect(me.guarding).toBe(false);
  });

  it("กระโดดถอยและวาร์ปผ่านมอนสเตอร์โดยไม่ทำดาเมจ", () => {
    for (const job of ["archer", "mage"] as const) {
      const { game, me } = start(job);
      pin(game, { x: 330, y: 480 });
      const events = game.run(TICK * 4, () => me.step(arena([]), { dx: 0, dy: 0, dash: 0 }, game.now));
      expect(me.x, job).toBe(job === "mage" ? 380 : 364);
      expect(dealt(events), job).toEqual([]);
    }
  });
});

describe("ช่องโหว่", () => {
  it.each(["sword", "archer", "mage"] as const)("%s โจมตีจากเขตปลอดภัยไม่มีดาเมจทุกท่า และมอนสเตอร์ไม่ตื่น", (job) => {
    const { game, me } = start(job, 1, { safe: { x: 300, y: 480, radius: 30 } });
    const [slime] = pin(game, { x: 335, y: 480 });
    me.angle = 0;
    me.attacking = true;
    me.castSkill(1, 0, game.now);
    game.run(1000);
    me.castSkill(3, 0, game.now);
    game.run(3000);
    game.run(TICK * 4, () => me.step(arena([]), { dx: 0, dy: 0, dash: Math.PI }, game.now));
    expect(dealt(game.events)).toEqual([]);
    expect(slime!.hp).toBe(slime!.stats.hp);
    expect(slime!.busy).toBe(false);
  });

  it("ยิงในเขตปลอดภัยแล้วก้าวออกก่อนกระสุนถึง ก็ยังไม่มีดาเมจ", () => {
    const { game, me } = start("archer", 1, { safe: { x: 300, y: 480, radius: 30 } });
    pin(game, { x: 400, y: 480 });
    shoot(game, me);
    me.y += 40;
    expect(dealt(game.run(600))).toEqual([]);
  });

  it.each(["ออกจากห้อง", "ตาย"])("เจ้าของ%sก่อนกระสุนถึง กระสุนหายและไม่มีดาเมจ", (how) => {
    const { game, me } = start("archer", 1, { kind: "goblin" });
    const [goblin] = pin(game, { x: 400, y: 480 });
    me.castSkill(3, 0, game.now);
    shoot(game, me);
    const before = goblin!.hp;
    if (how === "ตาย") me.hurt(1e9, game.now);
    else game.fighters.splice(0);
    const events = game.run(3000);
    expect(dealt(events)).toEqual([]);
    expect(of(events, "shotEnd")).toHaveLength(1);
    expect(goblin!.hp).toBe(before);
    expect(me.loot).toEqual([]);
  });
});
