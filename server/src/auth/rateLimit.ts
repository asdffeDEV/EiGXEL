export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get size(): number {
    return this.windows.size;
  }

  /** นับหนึ่งครั้ง คืน false เมื่อเกินโควตา */
  hit(key: string): boolean {
    const now = this.now();
    for (const [k, w] of this.windows) if (w.resetAt <= now) this.windows.delete(k);
    const window = this.windows.get(key) ?? { count: 0, resetAt: now + this.windowMs };
    this.windows.set(key, window);
    if (window.count >= this.max) return false;
    window.count++;
    return true;
  }

  /** คืนโควตาหนึ่งครั้ง ใช้เมื่อผลลัพธ์ไม่ควรถูกนับ */
  refund(key: string): void {
    const window = this.windows.get(key);
    if (window && window.count > 0) window.count--;
  }
}
