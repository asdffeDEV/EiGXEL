import { DASH, GUARD, type FxEvent, type GameMap, type MonsterKind, SKILLS, buildMap, playerStats } from "@mmo/shared";
import { expect, it } from "vitest";
import { FieldCombat } from "../src/combat/FieldCombat.ts";
import { Fighter } from "../src/combat/Fighter.ts";

const TICK = 50;
const [CLEAVE_SKILL, DASH_SKILL, GUARD_SKILL] = SKILLS.sword;

function setup(kind: MonsterKind = "slime", level = 3) {
  const spawns: GameMap["spawns"] = [{ kind, level: [level, level], count: 1, x: 29, y: 29, w: 2, h: 2 }];
  const map = buildMap({
    id: "field", name: "ลานทดสอบ", theme: "x", rows: Array.from({ length: 60 }, () => ".".repeat(60)),
    objects: [], lights: [], gates: [], spawn: { x: 480, y: 480 }, spawns,
  });
  // 0.5 = ไม่หลบ ไม่คริ
  const combat = new FieldCombat(map, { random: () => 0.5 });
  const monster = [...combat.monsters.values()][0]!;
  let now = 1_000_000;
  let fighter!: Fighter;
  return {
    map, combat, monster,
    get now() { return now; },
    add(x: number, y: number, fighterLevel = 10) {
      return fighter = new Fighter({ id: "a", accountId: "1", x, y, level: fighterLevel, xp: 0, hp: null, mana: null });
    },
    run(ms: number, each: () => void = () => {}) {
      const events: FxEvent[] = [];
      for (let t = 0; t < ms; t += TICK) { now += TICK; each(); events.push(...combat.tick(now, [fighter])); }
      return events;
    },
  };
}
type Game = ReturnType<typeof setup>;
const dash = (game: Game, me: Fighter, angle: number, steps: number = DASH.ticks) => game.run(TICK * steps, () => me.step(game.map, { dx: 0, dy: 0, dash: angle }, game.now));
const hits = (events: FxEvent[]) => events.filter((e) => e.t === "hit" && e.from === "a");
const casts = (events: FxEvent[]) => events.filter((e) => e.t === "swing" && e.skill);

it("พุ่งในที่โล่งได้ 64 หน่วย ใช้มานา และโดนมอนสเตอร์บนทางตัวละครั้ง", () => {
  const game = setup("goblin", 8);
  const me = game.add(game.monster.x - 30, game.monster.y);
  const from = me.x;
  const events = dash(game, me, 0);
  expect(me.x - from).toBe(64);
  expect(me.mana).toBeCloseTo(me.stats.mana - DASH_SKILL.mana + 0.8, 5);
  expect(hits(events)).toHaveLength(1);
  expect(casts(events)).toEqual([{ t: "swing", id: "a", angle: 0, skill: 2 }]);
});

it("ส่งก้าวพุ่งเกิน 4 ก้าว หรือพุ่งซ้ำระหว่างคูลดาวน์ ไม่ได้ระยะเพิ่ม", () => {
  const game = setup();
  const me = game.add(100, 100);
  dash(game, me, 0, 30);
  expect(me.x).toBe(164);
  game.run(DASH_SKILL.cooldownMs - 30 * TICK);
  dash(game, me, 0);
  expect(me.x).toBe(228);
});

it("หยุดส่งก้าวพุ่งกลางทาง ทำต่อทีหลังไม่ได้ และเปลี่ยนมุมกลางทางไม่ได้", () => {
  const game = setup();
  const me = game.add(100, 100);
  dash(game, me, 0, 2);
  me.step(game.map, { dx: 0, dy: 0 }, game.now);
  dash(game, me, 0, 2);
  expect(me.x).toBe(132);
  const other = setup();
  const turned = other.add(100, 100);
  dash(other, turned, 0, 1);
  dash(other, turned, Math.PI / 2, 3);
  expect(turned).toMatchObject({ x: 164, y: 100 });
});

it("พุ่งไม่ได้แล้วถือเป็นก้าวเดินธรรมดา", () => {
  const game = setup();
  const me = game.add(100, 100, DASH_SKILL.level - 1);
  me.step(game.map, { dx: 1, dy: 0, dash: Math.PI / 2 }, game.now);
  expect(me).toMatchObject({ x: 104, y: 100, mana: me.stats.mana });
});

it("เลเวลไม่ถึงหรือมานาไม่พอ ใช้สกิลไม่ได้และไม่เสียมานา", () => {
  const game = setup();
  const low = game.add(100, 100, GUARD_SKILL.level - 1);
  low.castSkill(3, 0, game.now);
  expect(casts(game.run(500))).toEqual([]);
  expect(low).toMatchObject({ guarding: false, mana: low.stats.mana });
  const dry = game.add(100, 100, 10);
  dry.mana = 1;
  dry.castSkill(1, 0, game.now);
  expect(casts(game.run(500))).toEqual([]);
  expect(dry.mana).toBeCloseTo(3, 5);
});

it("ฟันกว้างโดนด้านข้างที่ฟันธรรมดาไม่โดน และแรงกว่า 1.6 เท่า", () => {
  const amount = (events: FxEvent[]) => events.flatMap((e) => (e.t === "hit" && e.from === "a" ? [e.amount] : []));
  const game = setup();
  const me = game.add(game.monster.x, game.monster.y - 25);
  // มอนสเตอร์อยู่ทางลง ผู้เล่นหันขวา
  me.angle = 0;
  me.attacking = true;
  expect(amount(game.run(TICK))).toEqual([]);
  me.attacking = false;
  me.castSkill(1, 0, game.now);
  expect(amount(game.run(TICK))).toEqual([Math.round(playerStats(10).atk * 1.6)]);
});

it("ตั้งรับลดดาเมจครึ่งหนึ่ง 4 วินาทีแล้วหมด", () => {
  const taken = (guard: boolean) => {
    const game = setup("goblin", 8);
    const me = game.add(game.monster.x + 15, game.monster.y);
    if (guard) me.castSkill(3, 0, game.now);
    const event = game.run(2000).find((e) => e.t === "hit" && e.to === "a");
    return event?.t === "hit" ? event.amount : 0;
  };
  expect(Math.abs(taken(true) - taken(false) / 2)).toBeLessThanOrEqual(1);
  const game = setup();
  const me = game.add(100, 100);
  me.castSkill(3, 0, game.now);
  game.run(GUARD.ms - TICK);
  expect(me.guarding).toBe(true);
  game.run(TICK * 2);
  expect(me.guarding).toBe(false);
});

it("กดสกิลก่อนหมดคูลดาวน์ 200 ms ได้ใช้ กดก่อน 400 ms ไม่ได้", () => {
  for (const [early, expected] of [[200, 1], [400, 0]] as const) {
    const game = setup();
    const me = game.add(100, 100);
    me.castSkill(1, 0, game.now);
    expect(casts(game.run(CLEAVE_SKILL.cooldownMs - early))).toHaveLength(1);
    me.castSkill(1, 0, game.now);
    expect(casts(game.run(1000))).toHaveLength(expected);
  }
});
