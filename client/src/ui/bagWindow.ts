import { BAG_SIZE, type BagAction, type BagEvent, ITEM_SLOTS, type Item, type ItemSlot, type Job, type ShopAction, canWear, sellPrice } from "@mmo/shared";
import { el } from "./dom.ts";
import { formatNumber } from "./format.ts";
import { itemCell, itemDetail } from "./itemView.ts";

const SLOT_NAMES: Record<ItemSlot, string> = { weapon: "อาวุธ", armor: "เกราะ", trinket: "เครื่องประดับ" };

/** ปุ่มยืนยันขึ้นแทนที่ปุ่มขายตรงจุดเดิม คลิกที่สองของดับเบิลคลิกจึงต้องไม่นับ */
const CONFIRM_AFTER_MS = 500;

/** กระเป๋า เปิดค้างไว้แล้วยังเดินและสู้ได้ ขายได้เมื่อเปิดร้านอยู่ */
export class BagWindow {
  private readonly gold = el("span", { className: "gold" });
  private readonly body = el("div");
  private readonly node: HTMLElement;
  private bag: BagEvent | undefined;
  private selected: string | undefined;
  /** กดขายของหายากครั้งแรกแล้ว รอกดซ้ำ */
  private confirming = false;
  private askedAt = 0;
  private shopping = false;
  private job: Job = "sword";

  constructor(root: HTMLElement, private readonly act: (action: BagAction) => void, private readonly trade: (action: ShopAction) => void, private readonly onClose: () => void) {
    const close = el("button", { type: "button", ariaLabel: "ปิดกระเป๋า" }, "✕");
    close.onclick = () => this.close();
    this.node = el("section", { className: "window bag", ariaLabel: "กระเป๋า", hidden: true }, el("header", {}, el("h2", {}, "กระเป๋า"), this.gold, close), this.body);
    root.append(this.node);
  }

  get isOpen(): boolean { return !this.node.hidden; }

  open(): void {
    this.node.hidden = false;
    this.draw();
  }

  close(): void {
    if (!this.isOpen) return;
    this.node.hidden = true;
    this.select(undefined);
    this.onClose();
  }

  set selling(value: boolean) {
    this.shopping = value;
    this.confirming = false;
    this.draw();
  }

  /** ชื่อและภาพอาวุธตามอาชีพ */
  setJob(job: Job): void {
    if (job === this.job) return;
    this.job = job;
    this.draw();
  }

  update(bag: BagEvent): void {
    const same = JSON.stringify(this.bag?.items) === JSON.stringify(bag.items);
    this.bag = bag;
    this.gold.textContent = `${formatNumber(bag.gold)} ทอง`;
    // ทองเข้าทุกครั้งที่ฆ่า ถ้าสร้างปุ่มใหม่ตอนกำลังกดอยู่ คลิกนั้นจะหาย
    if (same) return;
    if (!bag.items.some((item) => item.id === this.selected)) { this.selected = undefined; this.confirming = false; }
    this.draw();
  }

  private select(id: string | undefined): void {
    this.selected = id;
    this.confirming = false;
    this.draw();
  }

  private draw(): void {
    const { bag } = this;
    if (!this.isOpen || !bag) return;
    const cell = (item: Item) => itemCell(item, this.job, item.id === this.selected, () => this.select(item.id));
    const loose = bag.items.filter((item) => !item.on);
    const worn = (slot: ItemSlot) => bag.items.find((item) => item.on && item.slot === slot);
    const item = bag.items.find((i) => i.id === this.selected);
    this.body.replaceChildren(
      el("div", { className: "worn" }, ...ITEM_SLOTS.map((slot) => {
        const on = worn(slot);
        return el("div", {}, on ? cell(on) : el("span", { className: "cell empty" }), el("small", {}, SLOT_NAMES[slot]));
      })),
      el("p", { className: "count" }, `ในกระเป๋า ${loose.length} / ${BAG_SIZE}`),
      el("div", { className: "cells" }, ...loose.map(cell), ...Array.from({ length: Math.max(0, BAG_SIZE - loose.length) }, () => el("span", { className: "cell empty" }))),
      ...(item ? [itemDetail(item, this.job, worn(item.slot)), this.actions(item)] : [el("p", { className: "hint" }, "กดที่ของเพื่อดูค่าพลัง")]),
    );
  }

  private actions(item: Item): HTMLElement {
    const stuck = item.on && this.bag!.items.filter((i) => !i.on).length >= BAG_SIZE;
    const fits = canWear(item, this.job);
    const wear = el("button", { type: "button", className: "primary", disabled: stuck || !fits }, !fits ? "อาชีพนี้ใส่ไม่ได้" : stuck ? "กระเป๋าเต็ม ถอดไม่ได้" : item.on ? "ถอด" : "ใส่");
    wear.onclick = () => this.act({ do: item.on ? "unequip" : "equip", id: item.id });
    const row = el("div", { className: "actions" }, wear);
    if (this.shopping && !item.on) {
      const precious = item.rarity === "rare" || item.rarity === "legendary";
      const price = `${formatNumber(sellPrice(item))} ทอง`;
      const sell = el("button", { type: "button" }, this.confirming ? `กดอีกครั้งเพื่อขาย ${price}` : `ขาย ${price}`);
      sell.onclick = () => {
        if (this.confirming && performance.now() - this.askedAt < CONFIRM_AFTER_MS) return;
        if (!precious || this.confirming) return this.trade({ do: "sell", id: item.id });
        this.confirming = true;
        this.askedAt = performance.now();
        this.draw();
      };
      row.append(sell);
    }
    return row;
  }
}
