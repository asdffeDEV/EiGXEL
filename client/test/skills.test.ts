import { DASH, SKILLS } from "@mmo/shared";
import { expect, it } from "vitest";
import { Skills } from "../src/game/skills.ts";

const me = { level: 10, mana: 95, dead: false };
const [, DASH_SKILL] = SKILLS;

it("คูลดาวน์เริ่มเมื่อเซิร์ฟเวอร์ยืนยันท่า", () => {
  const skills = new Skills();
  expect(skills.remaining(1, 0)).toBe(0);
  skills.confirmed(1, 1000);
  expect(skills.remaining(1, 2000)).toBe(SKILLS[0].cooldownMs - 1000);
  expect(skills.remaining(1, 99_999)).toBe(0);
});

it("กดพุ่งแล้วได้มุมเดิมติดกัน 4 ก้าว และพุ่งซ้ำไม่ได้จนหมดคูลดาวน์", () => {
  const skills = new Skills();
  skills.pressDash(1.5, 0);
  expect(Array.from({ length: DASH.ticks + 1 }, () => skills.nextDash(me, 50))).toEqual([1.5, 1.5, 1.5, 1.5, undefined]);
  skills.confirmed(2, 100);
  skills.pressDash(1.5, 1000);
  expect(skills.nextDash(me, 1000)).toBeUndefined();
  skills.pressDash(2, 100 + DASH_SKILL.cooldownMs - 200);
  expect(skills.nextDash(me, 100 + DASH_SKILL.cooldownMs - 50)).toBeUndefined();
  expect(skills.nextDash(me, 100 + DASH_SKILL.cooldownMs)).toBe(2);
});

it("เลเวลไม่ถึง มานาไม่พอ หรือตาย ไม่พุ่งล่วงหน้า", () => {
  for (const state of [{ ...me, level: DASH_SKILL.level - 1 }, { ...me, mana: DASH_SKILL.mana - 1 }, { ...me, dead: true }]) {
    const skills = new Skills();
    skills.pressDash(0, 0);
    expect(skills.nextDash(state, 0)).toBeUndefined();
  }
});

it("เซิร์ฟเวอร์ไม่ยืนยันการพุ่งใน 1 วินาที ใช้ใหม่ได้", () => {
  const skills = new Skills();
  skills.pressDash(0, 0);
  for (let i = 0; i < DASH.ticks; i++) skills.nextDash(me, 0);
  expect(skills.remaining(2, 500)).toBeGreaterThan(0);
  expect(skills.remaining(2, 1001)).toBe(0);
});
