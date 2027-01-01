import { Avatar } from "../game/Avatar.ts";
import { Creature } from "../game/Creature.ts";
import type { WorldScene } from "../game/WorldScene.ts";

/** เฉพาะตอน dev: เปิด ?crowd=20 เพื่อวัดเวลาต่อภาพเมื่อมีตัวละครกำลังฟันและมอนสเตอร์ 34 ตัวเต็มจอ */
export function startCrowd(scene: WorldScene, count: number): void {
  const start = performance.now();
  const spawn = scene.serverPosition()!;
  const crowd = Array.from({ length: count }, (_, i) => {
    const player = { name: `bot${i}`, x: 0, y: 0, facing: "right", lastSeq: 0, online: true, level: 5, xp: 0, hp: 120, maxHp: 200, mana: 0, maxMana: 70, dead: false, guarding: i % 4 === 0, wounded: false, job: "", awakens: i % 12 };
    return { player, avatar: new Avatar(scene, player, false, start), x: spawn.x - 130 + (i % 7) * 40, y: spawn.y - 60 + Math.floor(i / 7) * 45 };
  });
  const kinds = ["slime", "wolf", "goblin"] as const;
  const monsters = Array.from({ length: 34 }, (_, i) => {
    const view = { kind: kinds[i % 3]!, level: 5, x: spawn.x - 150 + (i % 9) * 36, y: spawn.y - 70 + Math.floor(i / 9) * 38, facing: "left", hp: 20, maxHp: 50, pose: i % 2 ? "attack" : "walk", slowed: i % 5 === 0 };
    return { view, creature: new Creature(scene, view, start) };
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
      if (Math.floor(now / 500) !== Math.floor((now - 17) / 500)) avatar.swing(i, now);
      avatar.place(player, { x: x + (1 - Math.abs(phase)) * 80, y }, now);
    });
    for (const { view, creature } of monsters) creature.place(view, now);
    const sorted = [...frames].sort((a, b) => a - b);
    const average = frames.reduce((a, b) => a + b, 0) / frames.length;
    label.value = `${average.toFixed(2)} ms เฉลี่ย, ${sorted[Math.floor(sorted.length * 0.99)]!.toFixed(1)} ms ที่ 99%`;
  });
}
