import { el } from "./dom.ts";

export class Hud {
  private readonly count = el("span");
  private readonly zone = el("strong");

  constructor(root: HTMLElement, onSettings: () => void) {
    const settings = el("button", { type: "button" }, "ตั้งค่า");
    settings.onclick = () => { settings.blur(); onSettings(); };
    root.append(
      el("header", { className: "hud" }, this.zone, this.count, settings),
      el("p", { className: "keys" }, el("kbd", {}, "W A S D"), " เดิน  ", el("kbd", {}, "คลิกซ้ายค้าง"), " ฟัน  ", el("kbd", {}, "1 2 3"), " สกิล  ", el("kbd", {}, "E"), " ประตู  ", el("kbd", {}, "Enter"), " แชต"),
    );
  }

  setZone(name: string): void { this.zone.textContent = name; }

  setOnline(count: number): void {
    const text = `ออนไลน์ ${count} คน`;
    if (this.count.textContent !== text) this.count.textContent = text;
  }
}
