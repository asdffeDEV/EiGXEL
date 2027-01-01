import { playerStats } from "@mmo/shared";
import { expect, it } from "vitest";
import type { PlayerView } from "../src/net/connection.ts";
import { statRows } from "../src/ui/statRows.ts";

const view = (extra: Partial<PlayerView>): PlayerView => ({
  name: "hero", x: 0, y: 0, facing: "down", lastSeq: 0, online: true, level: 8, xp: 1234, hp: 205, maxHp: 260, mana: 65, maxMana: 85, dead: false, guarding: false, wounded: false, job: "", ...extra,
});

it("แสดงค่ารวมของที่ใส่", () => {
  expect(statRows(view({}), { ...playerStats(8), atk: 34, lifesteal: 0.03 })).toEqual([
    ["EXP", "1.2K / 14.7K"], ["HP", "205 / 260"], ["มานา", "65 / 85"], ["พลังโจมตี", "34"], ["ป้องกัน", "22"],
    ["คริติคอล", "5% (แรง 150%)"], ["หลบหลีก", "3%"], ["ดูดเลือด", "3%"], ["เจาะเกราะ", "0%"],
    ["ความเร็วโจมตี", "0%"], ["เร่งสกิล", "0%"], ["ฟื้นฟู", "1.3 /วินาที"],
  ]);
});

it("เลเวลสูงสุดไม่มี EXP ถัดไป", () => {
  expect(statRows(view({ level: 10, xp: 0 }), playerStats(10))[0]).toEqual(["EXP", "เลเวลสูงสุดแล้ว"]);
});
