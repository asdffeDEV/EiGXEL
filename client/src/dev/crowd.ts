import { TOWN } from "@mmo/shared";
import type * as Phaser from "phaser";
import { Avatar } from "../game/Avatar.ts";

/** เฉพาะตอน dev: เปิด ?crowd=20 เพื่อวัดเวลาต่อภาพเมื่อมีตัวละครเดินอยู่เต็มจอ */
export function startCrowd(scene: Phaser.Scene, count: number): void {
  const start = performance.now();
  const crowd = Array.from({ length: count }, (_, i) => {
    const player = { name: `bot${i}`, x: 0, y: 0, facing: "right", lastSeq: 0, online: true };
    return { player, avatar: new Avatar(scene, player, false, start), x: TOWN.spawn.x - 130 + (i % 7) * 40, y: TOWN.spawn.y - 60 + Math.floor(i / 7) * 45 };
  });
  const label = document.createElement("output");
  label.style.cssText = "position:fixed;top:12px;left:12px;font:16px monospace;color:#fff;background:#000";
  document.body.append(label);
  const frames: number[] = [];
  let last = start;
  scene.events.on("update", () => {
    const now = performance.now();
    frames.push(now - last);
    last = now;
    if (frames.length > 600) frames.shift();
    crowd.forEach(({ player, avatar, x, y }, i) => {
      const phase = ((now / 1000 + i * 0.3) % 2) - 1;
      player.facing = phase < 0 ? "right" : "left";
      avatar.place(player, { x: x + (1 - Math.abs(phase)) * 80, y }, now);
    });
    const sorted = [...frames].sort((a, b) => a - b);
    const average = frames.reduce((a, b) => a + b, 0) / frames.length;
    label.value = `${average.toFixed(2)} ms เฉลี่ย, ${sorted[Math.floor(sorted.length * 0.99)]!.toFixed(1)} ms ที่ 99%`;
  });
}
