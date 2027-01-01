import { type BagEvent, type Item, type Job, type UpgradeAction, type UpgradeEvent, isPrecious, upgradeChance } from "@mmo/shared";
import { el } from "./dom.ts";
import { formatNumber } from "./format.ts";
import { itemTitle } from "./itemText.ts";
import { itemCell } from "./itemView.ts";
import { chanceText, upgradeView } from "./upgradeView.ts";

/** คลิกที่สองของดับเบิลคลิกต้องไม่ตีขั้นถัดไปและไม่นับเป็นการยืนยัน */
const CLICK_GAP_MS = 500;

/** ทั่ง: เลือกของ เลือกของที่ใช้ตี แล้วตี */
export class UpgradeWindow {
  private readonly node: HTMLElement;
  private readonly gold = el("span", { className: "gold" });
  private readonly body = el("div");
  private bag: BagEvent | undefined;
  private job: Job = "sword";
  private selected: string | undefined;
  private material: string | undefined;
  private confirming = false;
  private clickedAt = -Infinity;
  private result: UpgradeEvent | undefined;
  private shown = "";

  constructor(root: HTMLElement, private readonly upgrade: (action: UpgradeAction) => void) {
    const close = el("button", { type: "button", ariaLabel: "ปิดหน้าตีบวก" }, "✕");
    close.onclick = () => this.close();
    this.node = el("section", { className: "window upgrade", ariaLabel: "ตีบวก", hidden: true }, el("header", {}, el("h2", {}, "ตีบวก"), this.gold, close), this.body);
    root.append(this.node);
  }

  get isOpen(): boolean { return !this.node.hidden; }

  open(): void {
    this.confirming = false;
    this.result = undefined;
    this.node.hidden = false;
    this.draw();
  }

  close(): void { this.node.hidden = true; }

  setJob(job: Job): void {
    this.job = job;
    this.draw();
  }

  update(bag: BagEvent): void {
    this.bag = bag;
    this.draw();
  }

  /** ผลที่เซิร์ฟเวอร์สุ่มแล้ว */
  finish(result: UpgradeEvent): void {
    this.result = result;
    this.draw();
  }

  private pick(id: string): void {
    this.selected = id;
    this.material = this.result = undefined;
    this.confirming = false;
    this.draw();
  }

  /** สร้างใหม่เฉพาะเมื่อมีอะไรเปลี่ยน ปุ่มที่กำลังกดอยู่จึงไม่หาย */
  private draw(): void {
    const { bag, job } = this;
    if (!this.isOpen || !bag) return;
    const shown = JSON.stringify([bag.gold, bag.items, job, this.selected, this.material, this.confirming, this.result]);
    if (shown === this.shown) return;
    this.shown = shown;
    this.gold.textContent = `${formatNumber(bag.gold)} ทอง`;
    const cells = (items: readonly Item[], selected: string | undefined, onPick: (id: string) => void) =>
      el("div", { className: "cells" }, ...items.map((item) => itemCell(item, job, item.id === selected, () => onPick(item.id))));
    const all = [...bag.items].sort((a, b) => Number(b.on) - Number(a.on));
    const item = bag.items.find((i) => i.id === this.selected);
    this.body.replaceChildren(
      el("p", { className: "count" }, "เลือกของที่จะตี ชิ้นที่ใส่อยู่ขึ้นก่อน"),
      cells(all, this.selected, (id) => this.pick(id)),
      ...(item ? this.forge(bag, item, cells) : [el("p", { className: "hint" }, bag.items.length > 0 ? "พลาดแล้วเสียทองและของที่ใช้ แต่ขั้นไม่ลดและของไม่แตก" : "ยังไม่มีของ หาได้จากมอนสเตอร์หรือพ่อค้า")]),
    );
  }

  private forge(bag: BagEvent, item: Item, cells: (items: readonly Item[], selected: string | undefined, onPick: (id: string) => void) => HTMLElement): HTMLElement[] {
    const { to, chance, price, rows, materials, material, blocked } = upgradeView(bag, item.id, this.material)!;
    const precious = material !== undefined && isPrecious(material);
    const go = el("button", { type: "button", className: "primary go", disabled: blocked !== undefined },
      blocked ?? (this.confirming ? `กดอีกครั้งเพื่อใช้ ${itemTitle(material!, this.job)}` : `ตีเป็น +${to}  ${price.toLocaleString("en")} ทอง`));
    go.onclick = () => {
      // ปล่อยโฟกัส ไม่งั้น Enter ที่ใช้เปิดแชตจะกลายเป็นกดตี
      go.blur();
      const now = performance.now();
      if (now - this.clickedAt < CLICK_GAP_MS) return;
      this.clickedAt = now;
      if (precious && !this.confirming) this.confirming = true;
      else {
        this.confirming = false;
        this.result = undefined;
        this.upgrade({ id: item.id, to, ...(material && { material: material.id }) });
      }
      this.draw();
    };
    const { result } = this;
    const note = result?.id !== item.id ? undefined
      : result.ok ? el("p", { className: "result up" }, `ติด! +${result.plus}`)
      : el("p", { className: "result down" }, `พลาด ครั้งหน้าโอกาส ${chanceText(upgradeChance(to, item.fails ?? 0))}`);
    return [
      el("div", { className: "item-detail" }, el("h3", { className: item.rarity }, itemTitle(item, this.job)),
        el("dl", {}, ...rows.flatMap(({ name, before, after }) => [el("dt", {}, name), el("dd", {}, `${before} →`), el("dd", { className: "up" }, after)]),
          el("dt", {}, "โอกาสติด"), el("dd", { className: "chance" }, chance), el("dd"))),
      ...(materials.length > 0 ? [el("p", { className: "count" }, "ใช้ของช่องเดียวกัน 1 ชิ้น หายทั้งติดและพลาด"), cells(materials, material?.id, (id) => { this.material = id; this.confirming = false; this.draw(); })] : []),
      ...(blocked === "ไม่มีของที่ใช้ตีได้" ? [el("p", { className: "count" }, `ต้องมีของช่องเดียวกันในกระเป๋า เลเวล ${Math.max(1, item.level - 2)} ขึ้นไป อาชีพไหนก็ได้`)] : []),
      el("div", { className: "outcome", role: "status" }, ...(note ? [note] : [])),
      go,
    ];
  }
}
