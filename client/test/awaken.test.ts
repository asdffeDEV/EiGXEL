import { JOBS } from "@mmo/shared";
import { expect, it } from "vitest";
import { auraOf } from "../src/game/aura.ts";
import { pointRows } from "../src/ui/pointRows.ts";

it("ออร่าเปลี่ยนสีที่ครั้งที่ 1, 3, 5, 10", () => {
  expect(auraOf(0)).toBeUndefined();
  const colors = [1, 3, 5, 10].map(auraOf);
  expect(new Set(colors).size).toBe(4);
  expect([2, 4, 9, 500].map(auraOf)).toEqual(colors);
});

const row = (key: string, job: (typeof JOBS)[number], awakens: number, points: Record<string, number>) => pointRows(job, { awakens, points }).find((r) => r.key === key)!;

it("แถวแต้มบอกชื่อสกิลของอาชีพ ผลสะสม และใส่ต่อได้หรือไม่", () => {
  expect(row("skill1", "sword", 3, { skill1: 2 })).toEqual({ key: "skill1", name: "ฟันกว้าง", effect: "ดาเมจ +20%", step: "แต้มละ ดาเมจ +10%", used: "2/5", can: true });
  expect(row("skill2", "archer", 9, { skill2: 5 })).toMatchObject({ name: "กระโดดถอย", effect: "คูลดาวน์ -30%", used: "5/5", can: false });
  expect(row("atk", "mage", 1, {})).toMatchObject({ name: "พลังโจมตี", effect: "", step: "แต้มละ +2%", used: "0", can: true });
  expect(row("atk", "mage", 1, { hp: 1 }).can).toBe(false);
  expect(row("hpRegen", "mage", 9, { hpRegen: 3 })).toMatchObject({ effect: "+0.6%", step: "แต้มละ +0.2%", used: "3" });
  for (const job of JOBS) expect(pointRows(job, { awakens: 0, points: {} })).toHaveLength(13);
});
