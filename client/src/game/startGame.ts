import * as Phaser from "phaser";
import type { Aim } from "./aim.ts";
import type { AutoAttack } from "./autoAttack.ts";
import type { Keyboard } from "./keyboard.ts";
import { WorldScene } from "./WorldScene.ts";

export async function startGame(parent: HTMLElement, keyboard: Keyboard, aim: Aim, auto: AutoAttack): Promise<WorldScene> {
  const scene = new WorldScene(keyboard, aim, auto);
  new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#1d2b26",
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE },
    input: { keyboard: false, mouse: false, touch: false },
    audio: { noAudio: true },
    banner: false,
    // ค่าเดิมคือรอไม่มีกำหนด ถ้าเน็ตค้างผู้เล่นจะติดหน้ารอตลอดไป แบบนี้รู้ผลใน 40 วินาที
    loader: { timeout: 20_000, maxRetries: 1 },
    scene,
  });
  await scene.created;
  return scene;
}
