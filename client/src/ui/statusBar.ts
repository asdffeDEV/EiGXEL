import { MAX_LEVEL, xpToNext } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { el } from "./dom.ts";
import { formatNumber, starred } from "./format.ts";

/** แถบหนึ่งเส้นพร้อมข้อความ */
class Meter {
  readonly element: HTMLElement;
  private readonly fill = el("i");
  private readonly text = el("span");

  constructor(private readonly name: string, className: string) {
    this.element = el("div", { className: `meter ${className}`, role: "meter", ariaLabel: name, ariaValueMin: "0" }, this.fill, this.text);
  }

  set(value: number, max: number, text = `${this.name} ${formatNumber(value)} / ${formatNumber(max)}`): void {
    if (this.text.textContent === text) return;
    this.text.textContent = text;
    this.element.ariaValueNow = String(value);
    this.element.ariaValueMax = String(max);
    this.element.ariaValueText = text;
    this.fill.style.width = `${max > 0 ? Math.min(100, (value / max) * 100) : 100}%`;
  }
}

/** HP มานา เลเวล และ EXP ของตัวเอง */
export class StatusBar {
  private readonly level = el("strong");
  private readonly hp = new Meter("HP", "hp");
  private readonly mana = new Meter("มานา", "mana");
  private readonly xp = new Meter("EXP", "xp");
  private readonly fallen = el("p", { className: "fallen", role: "status", hidden: true }, "คุณล้มลง กำลังกลับเมือง...");

  constructor(root: HTMLElement) {
    root.append(el("section", { className: "status", ariaLabel: "สถานะตัวละคร" }, this.level, this.hp.element, this.mana.element), this.xp.element, this.fallen);
  }

  update({ level, hp, maxHp, mana, maxMana, awakens, xp, dead, wounded }: PlayerView): void {
    const title = starred(`เลเวล ${level}`, awakens);
    if (this.level.textContent !== title) this.level.textContent = title;
    this.hp.set(hp, maxHp, `HP ${formatNumber(hp)} / ${formatNumber(maxHp)}${wounded ? "  แผลฉกรรจ์" : ""}`);
    this.hp.element.classList.toggle("wounded", wounded);
    this.mana.set(mana, maxMana);
    const next = xpToNext(level, awakens);
    this.xp.set(xp, next, level >= MAX_LEVEL ? "เลเวลสูงสุดแล้ว ไปที่แท่นตื่นพลังในเมืองได้" : `EXP ${formatNumber(xp)} / ${formatNumber(next)}`);
    this.fallen.hidden = !dead;
  }
}
