import { expect, it } from "vitest";
import type { PlayerView } from "../src/net/connection.ts";
import { statRows } from "../src/ui/statRows.ts";

const view = (extra: Partial<PlayerView>): PlayerView => ({
  name: "hero", x: 0, y: 0, facing: "down", lastSeq: 0, online: true, level: 8, xp: 1234, hp: 205, maxHp: 260, mana: 65, maxMana: 85, dead: false, guarding: false, wounded: false, ...extra,
});

it("แสดงค่าจริงของเลเวลนั้น", () => {
  expect(statRows(view({}))).toEqual([
    ["EXP", "1.2K / 10.5K"], ["HP", "205 / 260"], ["มานา", "65 / 85"], ["พลังโจมตี", "26"], ["ป้องกัน", "22"],
    ["คริติคอล", "5% (แรง 150%)"], ["หลบหลีก", "3%"], ["ดูดเลือด", "0%"], ["เจาะเกราะ", "0%"],
  ]);
});

it("เลเวลสูงสุดไม่มี EXP ถัดไป", () => {
  expect(statRows(view({ level: 10, xp: 0 }))[0]).toEqual(["EXP", "เลเวลสูงสุดแล้ว"]);
});
