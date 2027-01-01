import { DASH, SKILLS } from "@mmo/shared";
import { expect, it } from "vitest";
import { Skills, skillAngle } from "../src/game/skills.ts";

const me = { level: 10, mana: 95, dead: false };
const [, DASH_SKILL] = SKILLS.sword;

it("คูลดาวน์เริ่มเมื่อเซิร์ฟเวอร์ยืนยันท่า", () => {
  const skills = new Skills();
  expect(skills.remaining(1, 0)).toBe(0);
  skills.confirmed(1, 1000);
  expect(skills.remaining(1, 2000)).toBe(SKILLS.sword[0].cooldownMs - 1000);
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

const still = { dx: 0, dy: 0 } as const;
const [RIGHT, DOWN, LEFT, UP] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

it("ยืนเฉยๆ ใช้สกิลไปทางหน้าตัวละครทั้งสี่ทิศ", () => {
  for (const slot of [1, 2] as const) {
    for (const [facing, angle] of [["right", RIGHT], ["down", DOWN], ["left", LEFT], ["up", UP]] as const) {
      expect(skillAngle(slot, still, undefined, facing)).toBeCloseTo(angle, 5);
    }
  }
});

it("เดินอยู่ใช้สกิลไปทางที่เดิน รวมถึงทิศเฉียง", () => {
  for (const slot of [1, 2] as const) {
    expect(skillAngle(slot, { dx: -1, dy: 0 }, undefined, "left")).toBeCloseTo(LEFT, 5);
    expect(skillAngle(slot, { dx: 1, dy: 1 }, undefined, "right")).toBeCloseTo(Math.PI / 4, 5);
  }
});

it("กำลังฟันอยู่ ฟันกว้างไปทางที่ฟัน ส่วนพุ่งชนไปทางที่เดินก่อนเพื่อให้พุ่งหนีได้", () => {
  const swing = 0.7;
  expect(skillAngle(1, { dx: -1, dy: 0 }, swing, "right")).toBe(swing);
  expect(skillAngle(2, { dx: -1, dy: 0 }, swing, "right")).toBeCloseTo(LEFT, 5);
  expect(skillAngle(2, still, swing, "right")).toBe(swing);
});

it("เร่งสกิล 100% คูลดาวน์ที่เห็นและการพุ่งล่วงหน้าเหลือครึ่งเดียว", () => {
  const skills = new Skills();
  skills.haste = 1;
  skills.confirmed(1, 0);
  skills.confirmed(2, 0);
  expect(skills.remaining(1, 0)).toBe(SKILLS.sword[0].cooldownMs / 2);
  skills.pressDash(1, DASH_SKILL.cooldownMs / 2);
  expect(skills.nextDash(me, DASH_SKILL.cooldownMs / 2)).toBe(1);
});

it("กระโดดถอย: เดินอยู่ไปทางที่เดิน ยืนอยู่ถอยหลัง กำลังยิงถอยตรงข้ามเป้า ส่วนวาร์ปไปข้างหน้า", () => {
  expect(skillAngle(2, { dx: -1, dy: 0 }, 0.7, "right", "archer")).toBeCloseTo(LEFT, 5);
  expect(Math.cos(skillAngle(2, still, undefined, "right", "archer"))).toBeCloseTo(-1, 5);
  const away = skillAngle(2, still, 0.7, "right", "archer");
  expect([Math.cos(away), Math.sin(away)].map((v) => v.toFixed(5))).toEqual([-Math.cos(0.7), -Math.sin(0.7)].map((v) => v.toFixed(5)));
  expect(skillAngle(1, still, 0.7, "right", "archer")).toBe(0.7);
  expect(skillAngle(2, still, undefined, "right", "mage")).toBeCloseTo(0, 5);
});

it("วาร์ปใช้ก้าวเดียว และคูลดาวน์ของอาชีพ", () => {
  const skills = new Skills();
  skills.setJob("mage");
  skills.pressDash(1.5, 0);
  expect([skills.nextDash(me, 50), skills.nextDash(me, 100)]).toEqual([1.5, undefined]);
  skills.confirmed(1, 0);
  expect(skills.remaining(1, 0)).toBe(SKILLS.mage[0].cooldownMs);
});

it("แต้มลดคูลดาวน์ท่าพุ่งที่เห็น และเปลี่ยนอาชีพแล้วคูลดาวน์เก่าหาย", () => {
  const skills = new Skills();
  skills.points = { skill2: 5, skill1: 5 };
  skills.confirmed(2, 0);
  skills.confirmed(1, 0);
  expect(skills.remaining(2, 0)).toBeCloseTo(DASH_SKILL.cooldownMs * 0.7);
  expect(skills.remaining(1, 0)).toBe(SKILLS.sword[0].cooldownMs);
  skills.setJob("sword");
  expect(skills.remaining(1, 0)).toBeGreaterThan(0);
  skills.setJob("mage");
  expect([1, 2, 3].map((slot) => skills.remaining(slot as 1, 0))).toEqual([0, 0, 0]);
});

it("ล้างคูลดาวน์ทุกช่องได้โดยไม่เปลี่ยนอาชีพ", () => {
  const skills = new Skills();
  for (const slot of [1, 2, 3] as const) skills.confirmed(slot, 0);
  skills.clear();
  expect([1, 2, 3].map((slot) => skills.remaining(slot as 1, 0))).toEqual([0, 0, 0]);
});
