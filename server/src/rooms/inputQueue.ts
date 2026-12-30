import type { MoveInput } from "@mmo/shared";

const MAX_BURST = 5;
const MAX_QUEUED = 10;

/** จำกัดให้เดินเฉลี่ย 1 ก้าวต่อ tick แต่ยอมให้ตามทันเมื่อข้อความมาถึงเป็นกระจุก */
export class InputQueue {
  private queue: MoveInput[] = [];
  private budget = MAX_BURST - 1;
  private highestSeq = 0;

  push(input: MoveInput): void {
    if (input.seq <= this.highestSeq || this.queue.length >= MAX_QUEUED) return;
    this.highestSeq = input.seq;
    this.queue.push(input);
  }

  /** เรียกหนึ่งครั้งต่อ tick */
  take(): MoveInput[] {
    this.budget = Math.min(MAX_BURST, this.budget + 1);
    const taken = this.queue.splice(0, this.budget);
    this.budget -= taken.length;
    return taken;
  }
}
