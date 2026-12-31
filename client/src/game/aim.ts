import type { GameMap, Vec } from "@mmo/shared";
import { type CameraView, screenToWorld } from "./camera.ts";

/** เล็งด้วยเมาส์ กดซ้ายค้างเพื่อฟัน */
export class Aim {
  private pointer: Vec | undefined;
  private held = false;
  private active = true;
  private released: () => void = () => {};

  constructor(canvas: EventTarget, page: EventTarget = window) {
    const release = () => this.release();
    canvas.addEventListener("pointerdown", (event) => {
      const { button, clientX, clientY } = event as PointerEvent;
      if (button !== 0 || !this.active) return;
      this.pointer = { x: clientX, y: clientY };
      this.held = true;
    });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    page.addEventListener("pointermove", (event) => {
      const { buttons, clientX, clientY } = event as PointerEvent;
      this.pointer = { x: clientX, y: clientY };
      // ปล่อยปุ่มนอกหน้าต่างจะไม่มี pointerup
      if ((buttons & 1) === 0) release();
    });
    page.addEventListener("pointerup", (event) => { if ((event as PointerEvent).button === 0) release(); });
    page.addEventListener("pointercancel", release);
    page.addEventListener("blur", release);
    page.addEventListener("visibilitychange", release);
  }

  /** เรียกทันทีที่เลิกฟัน แม้หน้าเว็บถูกซ่อนและไม่วาดภาพแล้ว */
  onRelease(callback: () => void): void { this.released = callback; }

  get attacking(): boolean { return this.held; }

  get enabled(): boolean { return this.active; }
  set enabled(value: boolean) {
    this.active = value;
    this.release();
  }

  private release(): void {
    if (!this.held) return;
    this.held = false;
    this.released();
  }

  /** มุมจากจุด from ในโลกไปหาเมาส์ ยังไม่เคยขยับเมาส์ได้ทิศลง */
  angleFrom(from: Vec, center: Vec, camera: CameraView, map: Pick<GameMap, "width" | "height">): number {
    if (!this.pointer) return Math.PI / 2;
    const to = screenToWorld(this.pointer, center, camera, map);
    return Math.atan2(to.y - from.y, to.x - from.x);
  }
}
