import { ATTACK, type GameMap, type Job, MONSTERS, type MonsterKind, type Vec, clearShot, distance } from "@mmo/shared";

/** ไม่แตะเมาส์หรือคีย์บอร์ดนานเท่านี้ ออโต้ปิดเอง ไม่ให้เปิดทิ้งไว้เก็บเลเวล */
export const AUTO_IDLE_MS = 2 * 60_000;

/** หันไปฟันมอนสเตอร์ใกล้ตัวให้เอง ผู้เล่นยังเดินและใช้สกิลเอง */
export class AutoAttack {
  private active = true;
  private away = false;
  private lastInput: number;
  private stopped: () => void = () => {};

  constructor(private value: boolean, private readonly onChange: (on: boolean) => void, page: EventTarget = window, private readonly now = () => performance.now()) {
    this.lastInput = now();
    for (const type of ["keydown", "pointerdown", "pointermove"]) page.addEventListener(type, () => { this.lastInput = this.now(); });
    const leave = () => { this.away = true; this.stopped(); };
    page.addEventListener("blur", leave);
    page.addEventListener("visibilitychange", () => { if (document.hidden) leave(); });
    for (const type of ["focus", "keydown", "pointerdown"]) page.addEventListener(type, () => { this.away = false; });
  }

  /** เรียกทันทีเมื่อต้องหยุดฟัน แม้หน้าเว็บถูกซ่อนและไม่วาดภาพแล้ว */
  onStop(callback: () => void): void { this.stopped = callback; }

  get on(): boolean { return this.value; }

  /** false = เปิดแชตหรือหน้าต่างอยู่ ฟันต่อเองเมื่อปิด */
  set enabled(value: boolean) {
    this.active = value;
    if (!value) this.stopped();
  }

  toggle(): void { this.set(!this.value); }

  /** มุมไปหามอนสเตอร์ที่ใกล้ที่สุดที่โจมตีถึง */
  target(from: Vec, monsters: Iterable<Vec & { kind: MonsterKind }>, job: Job = "sword", map?: GameMap): number | undefined {
    if (!this.value || !this.active || this.away) return undefined;
    if (this.now() - this.lastInput >= AUTO_IDLE_MS) return void this.set(false);
    // โจมตีจากเขตปลอดภัยไม่มีดาเมจ
    if (map?.safe && distance(from, map.safe) <= map.safe.radius) return undefined;
    const { range, shot } = ATTACK[job];
    let nearest: Vec | undefined;
    let best = Infinity;
    for (const monster of monsters) {
      const away = distance(from, monster);
      if (away > range + MONSTERS[monster.kind].radius || away >= best) continue;
      if (shot && map && !clearShot(map, from, monster)) continue;
      [nearest, best] = [monster, away];
    }
    return nearest && Math.atan2(nearest.y - from.y, nearest.x - from.x);
  }

  private set(value: boolean): void {
    this.value = value;
    this.onChange(value);
  }
}
