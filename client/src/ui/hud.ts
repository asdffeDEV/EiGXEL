import { el } from "./dom.ts";

export class Hud {
  private readonly count = el("span");

  constructor(root: HTMLElement, zone: string, onSettings: () => void) {
    const settings = el("button", { type: "button" }, "ตั้งค่า");
    settings.onclick = () => { settings.blur(); onSettings(); };
    root.append(
      el("header", { className: "hud" }, el("strong", {}, zone), this.count, settings),
      el("p", { className: "keys" }, el("kbd", {}, "W A S D"), " เดิน  ", el("kbd", {}, "Enter"), " แชต"),
    );
  }

  setOnline(count: number): void {
    const text = `ออนไลน์ ${count} คน`;
    if (this.count.textContent !== text) this.count.textContent = text;
  }
}
