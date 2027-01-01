import { JOBS, JOB_INFO, type Job, SKILLS } from "@mmo/shared";
import { el } from "./dom.ts";
import { portrait } from "./portrait.ts";

/** คลิกที่สองของดับเบิลคลิกไม่นับเป็นการยืนยัน */
const CONFIRM_AFTER_MS = 500;
const LATER = "job-later";
const BARS = [["อึด", "tough"], ["แรง", "power"], ["ระยะ", "reach"]] as const;

/** หน้าเลือกอาชีพ เปิดเองในเมืองเมื่อยังไม่เลือก กดไว้ทีหลังแล้วไม่เปิดเองอีกจนกว่าจะเปิดแท็บใหม่ */
export class JobWindow {
  private readonly node: HTMLElement;
  private readonly buttons: Record<Job, HTMLButtonElement>;
  private asked: { job: Job; at: number } | undefined;
  private unchosen = false;
  /** เคยได้ข้อมูลตัวละครแล้ว */
  private known = false;

  constructor(root: HTMLElement, name: string, private readonly choose: (job: Job) => void) {
    const close = el("button", { type: "button", ariaLabel: "ปิดหน้าเลือกอาชีพ" }, "✕");
    const later = el("button", { type: "button" }, "ไว้ทีหลัง");
    close.onclick = later.onclick = () => this.close();
    this.buttons = Object.fromEntries(JOBS.map((job) => {
      const button = el("button", { type: "button" });
      // ปล่อยโฟกัส ไม่งั้น Enter ที่ใช้เปิดแชตจะกลายเป็นกดยืนยัน
      button.onclick = () => { button.blur(); this.press(job); };
      return [job, button];
    })) as Record<Job, HTMLButtonElement>;
    this.node = el("section", { className: "window jobs", ariaLabel: "เลือกอาชีพ", hidden: true },
      el("header", {}, el("h2", {}, "เลือกอาชีพ"), close),
      el("div", { className: "cards" }, ...JOBS.map((job) => this.card(job, name))),
      el("footer", {}, el("p", {}, "เลือกแล้วเปลี่ยนได้อีกครั้งตอนตื่นพลัง เลเวล ของ และทองอยู่ครบ"), later));
    root.append(this.node);
  }

  get isOpen(): boolean { return !this.node.hidden; }

  open(): void {
    this.ask(undefined);
    this.node.hidden = false;
  }

  close(): void {
    if (!this.isOpen) return;
    this.node.hidden = true;
    if (this.unchosen) sessionStorage.setItem(LATER, "1");
  }

  /** เรียกทุกครั้งที่ข้อมูลตัวละครเปลี่ยน */
  update(unchosen: boolean, inTown: boolean): void {
    // ผู้ดูแลให้เลือกใหม่ระหว่างเล่น
    if (unchosen && !this.unchosen && this.known) sessionStorage.removeItem(LATER);
    this.known = true;
    this.unchosen = unchosen;
    if (!unchosen || !inTown) this.node.hidden = true;
    else if (!this.isOpen && sessionStorage.getItem(LATER) === null) this.open();
  }

  private press(job: Job): void {
    if (this.asked?.job !== job) return this.ask(job);
    if (performance.now() - this.asked.at >= CONFIRM_AFTER_MS) this.choose(job);
  }

  private ask(job: Job | undefined): void {
    this.asked = job && { job, at: performance.now() };
    for (const each of JOBS) {
      const { name } = JOB_INFO[each];
      this.buttons[each].textContent = each === job ? `ยืนยันเป็น${name}` : "เลือก";
      this.buttons[each].className = each === job ? "primary" : "";
      this.buttons[each].ariaLabel = each === job ? `ยืนยันเป็น${name}` : `เลือก${name}`;
    }
  }

  private card(job: Job, player: string): HTMLElement {
    const { name, summary, bars } = JOB_INFO[job];
    return el("article", {}, portrait(job, player), el("h3", {}, name), el("p", {}, summary),
      el("ul", { className: "bars" }, ...BARS.map(([label, key]) => el("li", { ariaLabel: `${label} ${bars[key]} จาก 5` }, el("span", {}, label), ...Array.from({ length: 5 }, (_, i) => el("i", { className: i < bars[key] ? "full" : "" }))))),
      el("ol", {}, ...SKILLS[job].map((skill) => el("li", {}, el("strong", {}, skill.name), ` เลเวล ${skill.level}`, el("small", {}, skill.hint)))),
      this.buttons[job]);
  }
}
