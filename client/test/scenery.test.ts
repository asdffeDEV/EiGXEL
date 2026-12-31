import { existsSync } from "node:fs";
import { join } from "node:path";
import { TOWN, buildMap } from "@mmo/shared";
import { describe, expect, it } from "vitest";
import { cameraZoom } from "../src/game/camera.ts";
import { edgeFrame, groundPlan } from "../src/game/terrain.ts";
import { themeOf } from "../src/game/themes/index.ts";
import type { Theme } from "../src/game/themes/types.ts";

/** same() ที่ขาดเฉพาะทิศที่ระบุ */
const without = (...missing: string[]) => (dx: number, dy: number) => !missing.includes(`${dx},${dy}`);

describe("edgeFrame", () => {
  it("เลือกภาพขอบและมุมนอก", () => {
    expect(edgeFrame(without("0,-1", "-1,0"))).toBe(6);
    expect(edgeFrame(without("0,-1"))).toBe(7);
    expect(edgeFrame(without("0,-1", "1,0"))).toBe(8);
    expect(edgeFrame(without("-1,0"))).toBe(9);
    expect(edgeFrame(without("1,0"))).toBe(11);
    expect(edgeFrame(without("0,1", "-1,0"))).toBe(12);
    expect(edgeFrame(without("0,1"))).toBe(13);
    expect(edgeFrame(without("0,1", "1,0"))).toBe(14);
  });

  it("มุมในเมื่อขาดเฉพาะแนวทแยง และเนื้อเต็มเมื่อครบ", () => {
    expect([edgeFrame(without("1,1")), edgeFrame(without("-1,1")), edgeFrame(without("1,-1")), edgeFrame(without("-1,-1"))]).toEqual([1, 2, 4, 5]);
    expect(edgeFrame(without())).toBe(15);
  });
});

it("กล้องขยายเป็นเลขคู่เสมอ และไม่เห็นขอบว่างบนจอใหญ่", () => {
  expect(cameraZoom(1280, 720, TOWN)).toBe(4);
  expect(cameraZoom(3840, 2160, TOWN)).toBe(6);
  expect(cameraZoom(5120, 1440, TOWN)).toBe(8);
});

describe("ธีม", () => {
  const theme = themeOf(TOWN.theme);
  it("มีภาพจริงครบทุกชนิดของและพื้นที่แผนที่ใช้", () => {
    const urls = [theme.base, ...Object.values(theme.ground).map((g) => g.url), ...Object.values(theme.objects).map((o) => o.url)];
    for (const url of urls) expect(existsSync(join(import.meta.dirname, "../public", url)), url).toBe(true);
    for (const { type } of TOWN.objects) expect(theme.objects[type], type).toBeDefined();
    for (const tile of new Set(TOWN.tiles)) expect(".F".includes(tile) || theme.ground[tile], tile).toBeTruthy();
  });

  it("แผนที่เดียวกันเปลี่ยนหน้าตาได้ด้วยธีมอื่น", () => {
    const map = buildMap({ id: "town", name: "x", theme: "snow", rows: [".ss.", ".ss."], objects: [], lights: [], gates: [], spawn: { x: 0, y: 0 } });
    const snow: Theme = { ...theme, id: "snow", base: "/art/snow.png", ground: { s: { url: "/art/ice.png", edged: false, joins: "s" } } };
    const plan = groundPlan(map, snow);
    expect(plan.filter((d) => d.url === "/art/snow.png")).toHaveLength(8);
    expect(plan.filter((d) => d.url === "/art/ice.png").map((d) => [d.x, d.y])).toEqual([[1, 0], [2, 0], [1, 1], [2, 1]]);
    expect(groundPlan(map, theme).some((d) => d.url.includes("snow"))).toBe(false);
  });

  it("ไม่รู้จักธีมต้องบอกทันที", () => {
    expect(() => themeOf("ไม่มี")).toThrow("ไม่มี");
  });
});
