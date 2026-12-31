type Axis = -1 | 0 | 1;
const KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
const ACTIONS = ["KeyE", "Digit1", "Digit2", "Digit3", "KeyF", "KeyC", "KeyM", "KeyI", "KeyQ", "Escape"] as const;
export type ActionKey = (typeof ACTIONS)[number];

/** ใช้ event.code (ตำแหน่งปุ่ม) ไม่ใช่ตัวอักษร จึงเดินได้ทุกภาษาแป้นพิมพ์ */
export class Keyboard {
  private readonly held = new Set<string>();
  private active = true;
  private listeners: ((key: ActionKey) => void)[] = [];

  constructor(target: EventTarget) {
    target.addEventListener("keydown", (event) => {
      const { code, ctrlKey, metaKey, altKey, repeat } = event as KeyboardEvent;
      if (!this.active || ctrlKey || metaKey || altKey) return;
      if (KEYS.has(code)) this.held.add(code);
      const action = ACTIONS.find((key) => key === code);
      if (action && !repeat) for (const listener of this.listeners) listener(action);
    });
    target.addEventListener("keyup", (event) => { this.held.delete((event as KeyboardEvent).code); });
    target.addEventListener("blur", () => this.held.clear());
  }

  /** ปุ่มที่กดครั้งเดียว ค้างไว้ไม่นับซ้ำ */
  onPress(listener: (key: ActionKey) => void): void { this.listeners.push(listener); }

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
