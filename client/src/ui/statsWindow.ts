import type { Stats } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { el } from "./dom.ts";
import { statRows } from "./statRows.ts";

/** หน้าต่างค่าพลัง เปิดค้างไว้แล้วยังเดินและสู้ได้ */
export class StatsWindow {
  private readonly title = el("p");
  private readonly list = el("dl");
  private readonly node: HTMLElement;
  private me: PlayerView | undefined;
  private stats: Stats | undefined;
  private shown = "";

  constructor(root: HTMLElement) {
    const close = el("button", { type: "button", ariaLabel: "ปิดค่าพลัง" }, "✕");
    close.onclick = () => this.close();
    this.node = el("section", { className: "stats", ariaLabel: "ค่าพลัง", hidden: true }, el("header", {}, el("h2", {}, "ค่าพลัง"), close), this.title, this.list);
    root.append(this.node);
  }

  get isOpen(): boolean { return !this.node.hidden; }

  toggle(): void {
    this.node.hidden = !this.node.hidden;
    this.draw();
  }

  close(): void { this.node.hidden = true; }

  update(me: PlayerView, stats: Stats | undefined): void {
    [this.me, this.stats] = [me, stats];
    this.draw();
  }

  private draw(): void {
    if (this.node.hidden || !this.me || !this.stats) return;
    const rows = statRows(this.me, this.stats);
    const title = `${this.me.name}  นักดาบ  เลเวล ${this.me.level}`;
    const text = title + rows.join();
    if (text === this.shown) return;
    this.shown = text;
    this.title.textContent = title;
    this.list.replaceChildren(...rows.flatMap(([name, value]) => [el("dt", {}, name), el("dd", {}, value)]));
  }
}
