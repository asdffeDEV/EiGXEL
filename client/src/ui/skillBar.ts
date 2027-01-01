import { type Job, POTION, SKILLS, type SkillSlot, jobOf } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { el } from "./dom.ts";

/** สกิล 3 ช่องพร้อมคูลดาวน์และเลเวลที่ปลดล็อก */
export class SkillBar {
  private readonly slots = [1, 2, 3].map((slot) => {
    const shade = el("i");
    const wait = el("b");
    const note = el("small");
    const label = el("span");
    const button = el("button", { type: "button", className: "skill" }, shade, el("kbd", {}, String(slot)), wait, label, note);
    return { button, shade, wait, label, note };
  });

  private job: Job | undefined;
  private readonly autoState = el("small");
  private readonly auto = el("button", { type: "button", className: "skill auto", title: "โจมตีมอนสเตอร์ในระยะให้เอง" }, el("kbd", {}, "F"), el("span", {}, "ออโต้"), this.autoState);

  private readonly potionShade = el("i");
  private readonly potionWait = el("b");
  private readonly potionCount = el("small");
  private readonly potion = el("button", { type: "button", className: "skill potion", title: `ฟื้น HP ${POTION.heal * 100}%` }, this.potionShade, el("kbd", {}, "Q"), this.potionWait, el("span", {}, "ยา"), this.potionCount);

  constructor(root: HTMLElement, onUse: (slot: SkillSlot) => void, onAuto: () => void, onDrink: () => void) {
    root.append(el("section", { className: "skills", ariaLabel: "สกิล" }, ...this.slots.map(({ button }) => button), this.potion, this.auto));
    this.potion.onclick = () => { this.potion.blur(); onDrink(); };
    this.auto.onclick = () => { this.auto.blur(); onAuto(); };
    this.slots.forEach(({ button }, i) => {
      button.onclick = () => { button.blur(); onUse((i + 1) as SkillSlot); };
    });
  }

  setJob(job: Job): void {
    if (this.job === job) return;
    this.job = job;
    this.slots.forEach(({ button, label }, i) => {
      const { name, mana, hint } = SKILLS[job][i]!;
      label.textContent = name;
      button.title = `${hint} ใช้มานา ${mana}`;
    });
  }

  setAuto(on: boolean): void {
    this.auto.dataset.state = on ? "ready" : "off";
    this.auto.ariaPressed = String(on);
    this.autoState.textContent = on ? "เปิดอยู่" : "ปิดอยู่";
  }

  /** left คือคูลดาวน์ที่เหลือ */
  setPotion(count: number, left: number): void {
    const state = count === 0 ? "dry" : left > 0 ? "waiting" : "ready";
    if (this.potion.dataset.state !== state) this.potion.dataset.state = state;
    this.potionShade.style.height = `${(left / POTION.cooldownMs) * 100}%`;
    const seconds = left > 0 ? String(Math.ceil(left / 1000)) : "";
    if (this.potionWait.textContent !== seconds) this.potionWait.textContent = seconds;
    const text = `${count} ขวด`;
    if (this.potionCount.textContent !== text) this.potionCount.textContent = text;
  }

  update(me: PlayerView, remaining: (slot: SkillSlot) => number): void {
    const job = jobOf(me.job);
    this.setJob(job);
    this.slots.forEach(({ button, shade, wait, note }, i) => {
      const skill = SKILLS[job][i]!;
      const locked = me.level < skill.level;
      const left = remaining((i + 1) as SkillSlot);
      const state = locked ? "locked" : me.mana < skill.mana ? "dry" : left > 0 ? "waiting" : "ready";
      if (button.dataset.state !== state) button.dataset.state = state;
      shade.style.height = `${(left / skill.cooldownMs) * 100}%`;
      const seconds = left > 0 ? (left / 1000).toFixed(left < 1000 ? 1 : 0) : "";
      if (wait.textContent !== seconds) wait.textContent = seconds;
      const text = locked ? `เลเวล ${skill.level}` : `${skill.mana} มานา`;
      if (note.textContent !== text) note.textContent = text;
    });
  }
}
