import { expect, it } from "vitest";
import {
  ATTACK, type Job, MONSTERS, type MonsterKind, type Stats, attackIntervalMs, cooldownMs, BASIC_ATTACK, lifestealHeal, monsterStats, playerStats, rollHit,
} from "../src/index.ts";

const stats = (over: Partial<Stats> = {}): Stats => ({
  hp: 1000, mana: 0, atk: 100, def: 0, critChance: 0, critDamage: 1.5, dodge: 0, lifesteal: 0, penetration: 0, attackSpeed: 0, haste: 0, hpRegen: 0, ...over,
});
const always = (value: number) => () => value;
const damage = (a: Partial<Stats>, d: Partial<Stats> = {}, o: { multiplier?: number; reduction?: number } = {}) =>
  rollHit(stats(a), stats(d), { multiplier: 1, random: always(0.5), ...o }).amount;

it("เกราะ 100 ลดดาเมจครึ่งหนึ่ง", () => {
  expect(damage({}, { def: 100 })).toBe(50);
});

it("เจาะเกราะ 100% เมินเกราะ และ 200% ได้ดาเมจเพิ่ม 50%", () => {
  expect(damage({ penetration: 0.5 }, { def: 100 })).toBe(67);
  expect(damage({ penetration: 1 }, { def: 100 })).toBe(100);
  expect(damage({ penetration: 2 }, { def: 100 })).toBe(150);
});

it("คริติคอล 130% ติดเสมอ และบวกดาเมจคริติคอล 30%", () => {
  expect(rollHit(stats({ critChance: 1.3 }), stats(), { multiplier: 1, random: always(0.999) })).toEqual({ kind: "crit", amount: 180 });
  expect(rollHit(stats({ critChance: 0.05 }), stats(), { multiplier: 1, random: always(0.049) })).toEqual({ kind: "crit", amount: 150 });
  expect(rollHit(stats({ critChance: 0.05 }), stats(), { multiplier: 1, random: always(0.05) })).toEqual({ kind: "hit", amount: 100 });
});

it("หลบหลีกหยุดที่ 40% และท่าที่หลบไม่ได้โดนเสมอ", () => {
  const roll = (random: number, undodgeable = false) => rollHit(stats(), stats({ dodge: 0.9 }), { multiplier: 1, undodgeable, random: always(random) }).kind;
  expect(roll(0.39)).toBe("dodge");
  expect(roll(0.41)).toBe("hit");
  expect(roll(0, true)).toBe("hit");
});

it("ตัวคูณสกิลและตั้งรับลดดาเมจครึ่งหนึ่งหลังคิดเกราะ ดาเมจอย่างน้อย 1", () => {
  expect(damage({}, { def: 100 }, { multiplier: 1.6 })).toBe(80);
  expect(damage({}, { def: 100 }, { reduction: 0.5 })).toBe(25);
  expect(damage({ atk: 1 }, { def: 900 }, { reduction: 0.5 })).toBe(1);
});

it("ดูดเลือด 200% ทำ 10 ฟื้น 20 แต่ไม่เกิน 25% ของ HP สูงสุดต่อวินาที และวงกว้างได้ครึ่งเดียว", () => {
  const a = stats({ hp: 100, lifesteal: 2 });
  expect(lifestealHeal(10, a, { area: false, healedThisSecond: 0 })).toBe(20);
  expect(lifestealHeal(10, a, { area: true, healedThisSecond: 0 })).toBe(10);
  expect(lifestealHeal(1000, a, { area: false, healedThisSecond: 0 })).toBe(25);
  expect(lifestealHeal(1000, a, { area: false, healedThisSecond: 20 })).toBe(5);
  expect(lifestealHeal(1000, a, { area: false, healedThisSecond: 25 })).toBe(0);
});

it("ตีไม่เกิน 10 ครั้งต่อวินาที ส่วนเกินเป็นดาเมจ", () => {
  expect(attackIntervalMs(500, 0)).toEqual({ ms: 500, bonus: 0 });
  expect(attackIntervalMs(500, 4)).toEqual({ ms: 100, bonus: 0 });
  expect(attackIntervalMs(500, 9)).toEqual({ ms: 100, bonus: 1 });
});

it("เร่งสกิล 100% เหลือครึ่ง และไม่ต่ำกว่า 200 ms", () => {
  expect(cooldownMs(4000, 0)).toBe(4000);
  expect(cooldownMs(4000, 1)).toBe(2000);
  expect(cooldownMs(4000, 999)).toBe(200);
});

it("นักดาบชนะมอนสเตอร์เลเวลเท่ากันตัวต่อตัวแม้ไม่มีของ แต่ตั้งแต่หมาป่าขึ้นไปต้องเสียเลือดจริงจัง", () => {
  /** ดาเมจเฉลี่ยต่อครั้ง รวมโอกาสหลบและคริติคอล */
  const average = (a: Stats, d: Stats) => (1 - d.dodge) * (1 + a.critChance * (a.critDamage - 1)) * a.atk * 100 / (100 + d.def);
  for (const kind of Object.keys(MONSTERS) as MonsterKind[]) {
    const [from, to] = MONSTERS[kind].levels;
    for (let level = from; level <= to; level++) {
      const [me, foe] = [playerStats(level), monsterStats(kind, level)];
      const swings = Math.ceil(foe.hp / average(me, foe));
      const taken = Math.floor((swings * BASIC_ATTACK.intervalMs) / (MONSTERS[kind].windupMs + MONSTERS[kind].restMs)) + 1;
      expect(taken * average(foe, me), `${kind} เลเวล ${level}`).toBeLessThan(me.hp * 0.75);
      if (kind !== "slime") expect(taken * average(foe, me), `${kind} เลเวล ${level}`).toBeGreaterThan(me.hp * 0.25);
      // ไม่ง่ายจนฟันสองทีตาย และไม่นานจนน่าเบื่อ
      expect(swings, `${kind} เลเวล ${level}`).toBeGreaterThanOrEqual(3);
      expect(swings, `${kind} เลเวล ${level}`).toBeLessThanOrEqual(9);
    }
  }
});

it("ทุกอาชีพฆ่ามอนสเตอร์เลเวลเท่ากันใน 3-9 ครั้ง อาชีพระยะไกลไม่เร็วกว่านักดาบ และช้ากว่าไม่เกิน 45%", () => {
  const time = (job: Job, kind: MonsterKind, level: number) => {
    const [me, foe, { multiplier, intervalMs }] = [playerStats(level, job), monsterStats(kind, level), ATTACK[job]];
    const hit = (1 - foe.dodge) * (1 + me.critChance * (me.critDamage - 1)) * me.atk * multiplier * 100 / (100 + foe.def * (1 - me.penetration));
    const count = Math.ceil(foe.hp / hit);
    expect(count, `${job} ${kind} ${level}`).toBeGreaterThanOrEqual(3);
    expect(count, `${job} ${kind} ${level}`).toBeLessThanOrEqual(9);
    return count * intervalMs;
  };
  for (const kind of Object.keys(MONSTERS) as MonsterKind[]) {
    for (let level = MONSTERS[kind].levels[0]; level <= MONSTERS[kind].levels[1]; level++) {
      for (const job of ["archer", "mage"] as const) {
        const ratio = time(job, kind, level) / time("sword", kind, level);
        expect(ratio, `${job} ${kind} ${level}`).toBeGreaterThanOrEqual(1);
        expect(ratio, `${job} ${kind} ${level}`).toBeLessThanOrEqual(1.45);
      }
    }
  }
});
