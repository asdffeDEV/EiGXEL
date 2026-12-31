import { TILE, TOWN } from "@mmo/shared";
import { expect, it } from "vitest";
import { cameraZoom, viewArea } from "../src/game/camera.ts";

it("พื้นที่แสงคลุมจอที่เห็นจริงทุกตำแหน่ง รวมถึงมุมแผนที่ที่กล้องหยุดเลื่อน", () => {
  const [mapW, mapH] = [TOWN.width * TILE, TOWN.height * TILE];
  for (const [width, height] of [[1280, 720], [1920, 1080], [900, 2000], [360, 640], [5120, 1440]] as const) {
    const zoom = cameraZoom(width, height, TOWN);
    const [w, h] = [width / zoom, height / zoom];
    for (const x of [0, 40, mapW / 2, mapW]) {
      for (const y of [0, 40, mapH / 2, mapH]) {
        // ขอบจอจริงหลัง Phaser หนีบกล้องไว้ในแผนที่
        const seenLeft = Math.min(Math.max(x - w / 2, 0), mapW - w);
        const seenTop = Math.min(Math.max(y - h / 2, 0), mapH - h);
        const area = viewArea({ x, y }, { width, height, zoom }, TOWN);
        const where = `${width}x${height} ที่ ${x},${y}`;
        expect(area.left, where).toBeLessThanOrEqual(seenLeft);
        expect(area.top, where).toBeLessThanOrEqual(seenTop);
        expect(area.left + area.width, where).toBeGreaterThanOrEqual(seenLeft + w);
        expect(area.top + area.height, where).toBeGreaterThanOrEqual(seenTop + h);
      }
    }
  }
});
