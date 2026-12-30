import { TICK_RATE, type Vec } from "@mmo/shared";

const DELAY_MS = 100;
const PATCH_MS = 1000 / TICK_RATE;

/** แสดงผู้เล่นอื่นช้ากว่าจริง 100 ms เพื่อไล่ตำแหน่งให้ลื่น */
export class Interpolator {
  private samples: (Vec & { time: number })[] = [];

  push(pos: Vec, now: number): void {
    const last = this.samples.at(-1);
    // เซิร์ฟเวอร์ไม่ส่งอะไรตอนยืนนิ่ง จึงเติมจุดเดิมไว้ก่อนเริ่มเดิน
    if (last && now - last.time > PATCH_MS * 2) this.samples.push({ x: last.x, y: last.y, time: now - PATCH_MS });
    this.samples.push({ x: pos.x, y: pos.y, time: now });
    if (this.samples.length > 20) this.samples.shift();
  }

  at(now: number): Vec {
    const time = now - DELAY_MS;
    const after = this.samples.findIndex((s) => s.time > time);
    const b = this.samples.at(after)!; // -1 คือจุดล่าสุด
    const a = after > 0 ? this.samples[after - 1]! : b;
    if (a === b) return { x: b.x, y: b.y };
    const t = (time - a.time) / (b.time - a.time);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
}
