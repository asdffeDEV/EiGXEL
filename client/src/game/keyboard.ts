type Axis = -1 | 0 | 1;
const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

/** ใช้ event.code (ตำแหน่งปุ่ม) ไม่ใช่ตัวอักษร จึงเดินได้ทุกภาษาแป้นพิมพ์ */
export class Keyboard {
  private readonly held = new Set<string>();
  private active = true;

  constructor(target: EventTarget) {
    target.addEventListener("keydown", (event) => {
      const { code, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
      if (this.active && KEYS.has(code) && !ctrlKey && !metaKey && !altKey) this.held.add(code);
    });
    target.addEventListener("keyup", (event) => { this.held.delete((event as KeyboardEvent).code); });
    target.addEventListener("blur", () => this.held.clear());
  }

  get enabled(): boolean { return this.active; }
  set enabled(value: boolean) {
    this.active = value;
    this.held.clear();
  }

  direction(): { dx: Axis; dy: Axis } {
    const axis = (minus: string, plus: string) => (Number(this.held.has(plus)) - Number(this.held.has(minus))) as Axis;
    return { dx: axis("KeyA", "KeyD"), dy: axis("KeyW", "KeyS") };
  }
}
