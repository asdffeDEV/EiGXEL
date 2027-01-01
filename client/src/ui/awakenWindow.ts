import { JOBS, JOB_INFO, type Job, MAX_LEVEL, type PointAction, type Points, jobOf, pointsLeft } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { el } from "./dom.ts";
import { pointRows } from "./pointRows.ts";

/** คลิกที่สองของดับเบิลคลิกไม่นับเป็นการยืนยัน */
const CONFIRM_AFTER_MS = 500;

/** แท่นตื่นพลัง: เกิดใหม่และใส่แต้ม */
export class AwakenWindow {
  private readonly node: HTMLElement;
  private readonly title = el("h2");
  private readonly body = el("div");
  private me: Pick<PlayerView, "level" | "job" | "awakens"> | undefined;
  private points: Points = {};
  private target: Job | undefined;
  private askedAt: number | undefined;
  /** เวลาที่กดคืนแต้มครั้งแรก */
  private resetAt: number | undefined;
  private shown = "";

  constructor(root: HTMLElement, private readonly awaken: (job: Job) => void, private readonly change: (action: PointAction) => void) {
    const close = el("button", { type: "button", ariaLabel: "ปิดหน้าตื่นพลัง" }, "✕");
    close.onclick = () => this.close();
    this.node = el("section", { className: "window awaken", ariaLabel: "ตื่นพลัง", hidden: true }, el("header", {}, this.title, close), this.body);
    root.append(this.node);
  }

  get isOpen(): boolean { return !this.node.hidden; }

  open(): void {
    this.target = this.askedAt = this.resetAt = undefined;
    this.node.hidden = false;
    this.draw();
  }

  close(): void { this.node.hidden = true; }

  update({ level, job, awakens }: PlayerView, points: Points): void {
    // เพิ่งตื่นพลังสำเร็จ
    if (this.me && this.me.awakens !== awakens) this.target = this.askedAt = undefined;
    if (JSON.stringify(this.points) !== JSON.stringify(points)) this.resetAt = undefined;
    this.me = { level, job, awakens };
    this.points = points;
    this.draw();
  }

  /** สร้างใหม่เฉพาะเมื่อมีอะไรเปลี่ยน ปุ่มที่กำลังกดอยู่จึงไม่หาย */
  private draw(): void {
    const { me, points } = this;
    if (!this.isOpen || !me) return;
    const shown = JSON.stringify([me, points, this.target, this.askedAt, this.resetAt]);
    if (shown === this.shown) return;
    this.shown = shown;
    this.title.textContent = me.awakens > 0 ? `ตื่นพลัง ★${me.awakens}` : "ตื่นพลัง";
    this.body.replaceChildren(...this.rebirth(me), ...this.spending(jobOf(me.job), { awakens: me.awakens, points }));
  }

  private rebirth({ level, job }: { level: number; job: string }): HTMLElement[] {
    const now = jobOf(job);
    const target = this.target ?? now;
    const ready = level >= MAX_LEVEL;
    const asked = this.askedAt !== undefined;
    const button = this.button(!ready ? `ต้องเลเวล ${MAX_LEVEL} (ตอนนี้ ${level})` : asked ? `กดอีกครั้งเพื่อเกิดใหม่เป็น${JOB_INFO[target].name}` : "ตื่นพลัง", ready, () => {
      if (this.askedAt === undefined) this.askedAt = performance.now();
      else if (performance.now() - this.askedAt >= CONFIRM_AFTER_MS) return this.awaken(target);
      this.draw();
    });
    button.className = "primary go";
    return [
      el("dl", {},
        el("dt", {}, "ได้"), el("dd", {}, "HP และพลังโจมตีพื้นฐาน +5% และแต้ม 1 แต้ม"),
        el("dt", {}, "รีเซ็ต"), el("dd", {}, "เลเวลกลับเป็น 1 และ EXP เป็น 0 รอบต่อไปใช้ EXP เพิ่ม 10%"),
        el("dt", {}, "อยู่ครบ"), el("dd", {}, "ของ กระเป๋า ทอง ยา และโบนัสที่ได้แล้ว")),
      ...(ready ? [el("div", { className: "choices", role: "group", ariaLabel: "เกิดเป็น" }, el("span", {}, "เกิดเป็น"), ...JOBS.map((each) => {
        const choice = this.button(JOB_INFO[each].name, true, () => { this.target = each; this.askedAt = undefined; this.draw(); });
        choice.ariaPressed = String(each === target);
        return choice;
      }))] : []),
      ...(ready && target !== now ? [el("p", { className: "note" }, "เปลี่ยนอาชีพแล้วแต้มคืนทั้งหมด และอาวุธเดิมกลับเข้ากระเป๋า")] : []),
      button,
    ];
  }

  private spending(job: Job, awakening: { awakens: number; points: Points }): HTMLElement[] {
    if (awakening.awakens === 0) return [];
    return [
      el("div", { className: "left" }, el("strong", {}, `แต้มเหลือ ${Math.max(0, pointsLeft(awakening))}`),
        this.button(this.resetAt === undefined ? "คืนแต้มทั้งหมด" : "กดอีกครั้งเพื่อคืนแต้มทั้งหมด", Object.keys(awakening.points).length > 0, () => {
          if (this.resetAt === undefined) this.resetAt = performance.now();
          else if (performance.now() - this.resetAt >= CONFIRM_AFTER_MS) return this.change({ do: "reset" });
          this.draw();
        })),
      el("ul", {}, ...pointRows(job, awakening).map(({ key, name, effect, step, used, can }) => {
        const add = this.button("+", can, () => this.change({ do: "spend", key }));
        add.ariaLabel = `ใส่แต้ม ${name}`;
        return el("li", {}, el("span", {}, name, el("small", {}, effect || step)), el("b", {}, used), add);
      })),
    ];
  }

  private button(text: string, enabled: boolean, onClick: () => void): HTMLButtonElement {
    const button = el("button", { type: "button", disabled: !enabled }, text);
    // ปล่อยโฟกัส ไม่งั้น Enter ที่ใช้เปิดแชตจะกลายเป็นกดยืนยัน
    button.onclick = () => { button.blur(); onClick(); };
    return button;
  }
}
