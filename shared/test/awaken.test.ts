import { describe, expect, it } from "vitest";
import {
  type Awakening, JOBS, MAX_LEVEL, NOT_AWAKENED, POINTS, type PointKey, SKILLS, addXp, awakenedStats, isPointKey, playerStats, pointsLeft, skillCooldownMs, skillPower, spendPoint, xpToNext,
} from "../src/index.ts";

const at = (awakens: number, points: Record<string, number> = {}): Awakening => ({ awakens, points });
const wholeRun = (awakens: number) => Array.from({ length: MAX_LEVEL - 1 }, (_, i) => xpToNext(i + 1, awakens)).reduce((a, b) => a + b);

it("ยังไม่ตื่นพลัง ทุกค่าเท่าเดิมทุกอาชีพทุกเลเวล", () => {
  for (const job of JOBS) {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      expect(awakenedStats(level, job)).toEqual(playerStats(level, job));
      expect(awakenedStats(level, job, NOT_AWAKENED)).toEqual(playerStats(level, job));
    }
    for (const slot of [1, 2, 3] as const) {
      expect(skillPower(job, slot, {})).toBe(1);
      expect(skillCooldownMs(job, slot, 0, {})).toBe(SKILLS[job][slot - 1]!.cooldownMs);
    }
  }
});

it("HP และพลังโจมตี +5% ต่อครั้ง แต้มละ +2% บวกกันจากค่าพื้นฐาน", () => {
  const base = playerStats(10, "sword");
  expect(awakenedStats(10, "sword", at(5)).atk).toBeCloseTo(37.5);
  expect(awakenedStats(10, "sword", at(10))).toMatchObject({ atk: 45, hp: 450, def: base.def, mana: base.mana });
  expect(awakenedStats(10, "sword", at(10, { atk: 10 })).atk).toBeCloseTo(51);
  expect(awakenedStats(10, "sword", at(10, { hp: 10 })).hp).toBeCloseTo(510);
  const special = awakenedStats(10, "archer", at(9, { critChance: 1, critDamage: 1, dodge: 1, lifesteal: 1, penetration: 1, attackSpeed: 1, haste: 1, hpRegen: 1 }));
  const archer = playerStats(10, "archer");
  for (const key of ["critChance", "critDamage", "dodge", "lifesteal", "penetration", "attackSpeed", "haste"] as const) expect(special[key], key).toBeCloseTo(archer[key] + 0.02);
  expect(special.hpRegen).toBeCloseTo(archer.hpRegen + 0.002);
});

it("EXP เพิ่ม 10% ของตารางเดิมต่อครั้ง ไม่มีเพดาน", () => {
  expect([0, 1, 10, 50].map((n) => xpToNext(1, n))).toEqual([60, 66, 120, 360]);
  expect([0, 1, 10, 50].map(wholeRun)).toEqual([62_510, 68_761, 125_020, 375_060]);
  expect(xpToNext(MAX_LEVEL, 3)).toBe(0);
  expect(addXp({ level: 1, xp: 0, awakens: 1 }, 65)).toMatchObject({ level: 1, xp: 65 });
  expect(addXp({ level: 1, xp: 0, awakens: 1 }, 66)).toMatchObject({ level: 2, xp: 0, levelsGained: 1 });
});

describe("แต้ม", () => {
  it("ได้เท่าจำนวนครั้ง ใส่เกินที่มีหรือเกินเพดานไม่ได้ และไม่แก้ของเดิม", () => {
    const points = { atk: 1 };
    expect(pointsLeft(at(3, points))).toBe(2);
    expect(spendPoint(at(3, points), "atk")).toEqual({ atk: 2 });
    expect(spendPoint(at(3, points), "skill1")).toEqual({ atk: 1, skill1: 1 });
    expect(points).toEqual({ atk: 1 });
    expect(spendPoint(at(1, points), "hp")).toBeUndefined();
    expect(spendPoint(at(99, { skill2: 5 }), "skill2")).toBeUndefined();
    expect(spendPoint(at(99, { dodge: 16 }), "dodge")).toBeUndefined();
    expect(spendPoint(at(9999, { atk: 5000 }), "atk")).toEqual({ atk: 5001 });
  });

  it("ช่องที่รุ่นนี้ไม่รู้จักนับว่าใช้แล้วแต่ไม่มีผล และรับเฉพาะชื่อช่องจริง", () => {
    const future = at(3, { upclass: 2 });
    expect(pointsLeft(future)).toBe(1);
    expect(awakenedStats(5, "mage", future)).toEqual(awakenedStats(5, "mage", at(3)));
    expect(["atk", "skill3", "__proto__", "toString", "upclass", 1].map(isPointKey)).toEqual([true, true, false, false, false, false]);
  });

  it("แต้มสกิล: ท่าโจมตีแรงขึ้น ท่าเคลื่อนที่และตั้งรับคูลดาวน์สั้นลง", () => {
    expect(JOBS.map((job) => SKILLS[job].map((skill) => skill.rank))).toEqual([["power", "cooldown", "cooldown"], ["power", "cooldown", "power"], ["power", "cooldown", "power"]]);
    expect(skillPower("sword", 1, { skill1: 5 })).toBeCloseTo(1.5);
    expect(skillPower("sword", 2, { skill2: 5 })).toBe(1);
    expect(skillCooldownMs("sword", 2, 0, { skill2: 5 })).toBeCloseTo(4900);
    expect(skillCooldownMs("sword", 1, 0, { skill1: 5 })).toBe(4000);
    expect(skillCooldownMs("sword", 2, 1, { skill2: 5 })).toBeCloseTo(2450);
    expect(skillCooldownMs("sword", 2, 1000, { skill2: 5 })).toBe(200);
  });

  it("ทุกช่องมีเพดานและลำดับครบ", () => {
    for (const key of Object.keys(POINTS) as PointKey[]) expect(POINTS[key].max, key).toBeGreaterThan(0);
    expect(Object.keys(POINTS)).toHaveLength(13);
  });
});

it("HP เป็นจำนวนเต็มเสมอ เพราะส่งผ่านเครือข่ายเป็นจำนวนเต็ม", () => {
  for (const job of JOBS) for (let n = 0; n < 30; n++) expect(Number.isInteger(awakenedStats(1 + (n % 10), job, at(n, { hp: n })).hp)).toBe(true);
});
