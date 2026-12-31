import { MONSTERS, type MonsterKind } from "@mmo/shared";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { CREATURES, creatureFrame } from "../src/game/creatureFrames.ts";

/** ขนาดภาพอ่านจากหัวไฟล์ PNG */
const size = (url: string) => {
  const png = readFileSync(join(import.meta.dirname, "../public", url));
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};

it.each(Object.keys(MONSTERS) as MonsterKind[])("%s มีภาพครบทุกท่าทุกทิศในแผ่นจริง", (kind) => {
  const { url, death } = CREATURES[kind];
  const { width, height } = size(url);
  expect(width).toBe(8 * 64);
  expect(height).toBe((death > 0 ? 12 : 8) * 64);
  for (const facing of ["up", "left", "down", "right"]) {
    for (const pose of ["stand", "walk", "attack", "die"] as const) {
      for (const progress of [0, 0.5, 1]) {
        const frame = creatureFrame(kind, pose, facing, progress);
        expect(frame).toBeGreaterThanOrEqual(0);
        expect(frame).toBeLessThan((height / 64) * 8);
      }
    }
  }
});

it("เลือกแถวตามท่าและทิศ", () => {
  expect(creatureFrame("wolf", "stand", "left", 0)).toBe(8);
  expect(creatureFrame("wolf", "walk", "left", 0)).toBe(8 + 1);
  expect(creatureFrame("wolf", "attack", "right", 1)).toBe(7 * 8 + 4);
  expect(creatureFrame("goblin", "die", "down", 1)).toBe(10 * 8 + 3);
});
