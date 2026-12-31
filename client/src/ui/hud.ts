import { el } from "./dom.ts";

export class Hud {
  private readonly count = el("span");
  private readonly zone = el("strong");

  constructor(root: HTMLElement, onSettings: () => void, onStats: () => void) {
    const stats = el("button", { type: "button" }, "ค่าพลัง");
    stats.onclick = () => { stats.blur(); onStats(); };
    const settings = el("button", { type: "button" }, "ตั้งค่า");
    settings.onclick = () => { settings.blur(); onSettings(); };
    root.append(
      el("header", { className: "hud" }, this.zone, this.count, stats, settings),
      el("p", { className: "keys" }, el("kbd", {}, "W A S D"), " เดิน  ", el("kbd", {}, "คลิกซ้ายค้าง"), " ฟัน  ", el("kbd", {}, "1 2 3"), " สกิล  ", el("kbd", {}, "F"), " ออโต้  ", el("kbd", {}, "E"), " ประตู  ", el("kbd", {}, "C"), " ค่าพลัง  ", el("kbd", {}, "M"), " แผนที่  ", el("kbd", {}, "Enter"), " แชต"),
    );
  }

  setZone(name: string): void { this.zone.textContent = name; }

  setOnline(count: number): void {
    const text = `ออนไลน์ ${count} คน`;
    if (this.count.textContent !== text) this.count.textContent = text;
  }
}
