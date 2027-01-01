import { el } from "./dom.ts";
import { formatNumber } from "./format.ts";

export class Hud {
  private readonly count = el("span");
  private readonly zone = el("strong");
  private readonly gold = el("span", { className: "gold" });
  private readonly job = el("button", { type: "button", className: "primary", hidden: true }, "เลือกอาชีพ");

  constructor(root: HTMLElement, onSettings: () => void, onStats: () => void, onBag: () => void, onJob: () => void) {
    this.job.onclick = () => { this.job.blur(); onJob(); };
    const bag = el("button", { type: "button" }, "กระเป๋า");
    bag.onclick = () => { bag.blur(); onBag(); };
    const stats = el("button", { type: "button" }, "ค่าพลัง");
    stats.onclick = () => { stats.blur(); onStats(); };
    const settings = el("button", { type: "button" }, "ตั้งค่า");
    settings.onclick = () => { settings.blur(); onSettings(); };
    root.append(
      el("header", { className: "hud" }, this.zone, this.count, this.gold, this.job, bag, stats, settings),
      el("p", { className: "keys" }, el("kbd", {}, "W A S D"), " เดิน  ", el("kbd", {}, "คลิกซ้ายค้าง"), " โจมตี  ", el("kbd", {}, "1 2 3"), " สกิล  ", el("kbd", {}, "F"), " ออโต้  ", el("kbd", {}, "E"), " ประตู/ร้าน  ", el("kbd", {}, "Q"), " ยา  ", el("kbd", {}, "I"), " กระเป๋า  ", el("kbd", {}, "C"), " ค่าพลัง  ", el("kbd", {}, "M"), " แผนที่  ", el("kbd", {}, "Enter"), " แชต"),
    );
  }

  /** ปุ่มเลือกอาชีพอยู่จนกว่าจะเลือก */
  setUnchosen(value: boolean): void { if (this.job.hidden === value) this.job.hidden = !value; }

  setZone(name: string): void { this.zone.textContent = name; }

  setGold(gold: number): void { this.gold.textContent = `${formatNumber(gold)} ทอง`; }

  setOnline(count: number): void {
    const text = `ออนไลน์ ${count} คน`;
    if (this.count.textContent !== text) this.count.textContent = text;
  }
}
