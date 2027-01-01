import { type Axis, type Grid, type Job, type MoveInput, type Vec, TICK_RATE, stepInput } from "@mmo/shared";

/** ยืนนิ่งครบ 1 วินาทีแล้วยังไม่ถูกยืนยัน แปลว่าคำสั่งหายระหว่างทาง */
const LOST_AFTER_TICKS = TICK_RATE;

/** เดินทันทีที่กด แล้วปรับตามเซิร์ฟเวอร์โดยเล่นซ้ำเฉพาะก้าวที่ยังไม่ยืนยัน */
export class Predictor {
  job: Job = "sword";
  private previous: Vec;
  private current: Vec;
  private confirmed: Vec;
  private pending: MoveInput[] = [];
  private idleTicks = 0;

  constructor(private readonly map: Grid, start: Vec, private seq = 0) {
    this.previous = this.current = this.confirmed = { x: start.x, y: start.y };
  }

  /** dash คือมุมพุ่งของก้าวนี้ */
  tick(dx: Axis, dy: Axis, dash?: number): MoveInput | null {
    this.previous = this.current;
    if (dx === 0 && dy === 0 && dash === undefined) {
      if (this.pending.length > 0 && ++this.idleTicks >= LOST_AFTER_TICKS) {
        this.pending = [];
        this.previous = this.current = this.confirmed;
      }
      return null;
    }
    this.idleTicks = 0;
    const input: MoveInput = { seq: ++this.seq, dx, dy, ...(dash !== undefined && { dash }) };
    this.pending.push(input);
    this.current = stepInput(this.map, this.current, input, this.job);
    return input;
  }

  reconcile(server: Vec, lastSeq: number): void {
    this.confirmed = { x: server.x, y: server.y };
    this.pending = this.pending.filter((input) => input.seq > lastSeq);
    let next = this.confirmed;
    for (const input of this.pending) next = stepInput(this.map, next, input, this.job);
    this.previous = {
      x: this.previous.x + next.x - this.current.x,
      y: this.previous.y + next.y - this.current.y,
    };
    this.current = next;
  }

  /** alpha 0-1 คือเวลาที่ผ่านไปนับจาก tick ล่าสุด */
  renderPosition(alpha: number): Vec {
    return {
      x: this.previous.x + (this.current.x - this.previous.x) * alpha,
      y: this.previous.y + (this.current.y - this.previous.y) * alpha,
    };
  }
}
