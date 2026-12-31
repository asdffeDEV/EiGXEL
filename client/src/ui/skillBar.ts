import { SKILLS, type SkillSlot } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { el } from "./dom.ts";

/** สกิล 3 ช่องพร้อมคูลดาวน์และเลเวลที่ปลดล็อก */
export class SkillBar {
  private readonly slots = SKILLS.map(({ id, name, mana }, i) => {
    const shade = el("i");
    const wait = el("b");
    const note = el("small");
    const button = el("button", { type: "button", className: `skill ${id}`, title: `${name} ใช้มานา ${mana}` },
      shade, el("kbd", {}, String(i + 1)), wait, el("span", {}, name), note);
    return { button, shade, wait, note };
  });

  private readonly autoState = el("small");
  private readonly auto = el("button", { type: "button", className: "skill auto", title: "ฟันมอนสเตอร์ใกล้ตัวให้เอง" }, el("kbd", {}, "F"), el("span", {}, "ออโต้"), this.autoState);

  constructor(root: HTMLElement, onUse: (slot: SkillSlot) => void, onAuto: () => void) {
    root.append(el("section", { className: "skills", ariaLabel: "สกิล" }, ...this.slots.map(({ button }) => button), this.auto));
    this.auto.onclick = () => { this.auto.blur(); onAuto(); };
    this.slots.forEach(({ button }, i) => {
      button.onclick = () => { button.blur(); onUse((i + 1) as SkillSlot); };
    });
  }

  setAuto(on: boolean): void {
    this.auto.dataset.state = on ? "ready" : "off";
    this.auto.ariaPressed = String(on);
    this.autoState.textContent = on ? "เปิดอยู่" : "ปิดอยู่";
  }

  update(me: PlayerView, remaining: (slot: SkillSlot) => number): void {
    this.slots.forEach(({ button, shade, wait, note }, i) => {
      const skill = SKILLS[i]!;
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
