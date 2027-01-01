import { BAG_SIZE, type BagEvent, type Job, MAX_POTIONS, POTION, type ShopAction, buyPrice, itemIcon, itemName, sellPrice, shopStock } from "@mmo/shared";
import { el } from "./dom.ts";
import { formatNumber } from "./format.ts";
import { statSummary } from "./itemText.ts";
import { iconImage } from "./itemView.ts";

/** ร้านพ่อค้า ซื้อที่นี่ ส่วนการขายทีละชิ้นกดจากกระเป๋าที่เปิดคู่กัน */
export class ShopWindow {
  private readonly body = el("div", { className: "goods" });
  private readonly node: HTMLElement;
  private bag: BagEvent | undefined;
  private level = 1;
  private job: Job = "sword";

  constructor(root: HTMLElement, private readonly trade: (action: ShopAction) => void, private readonly onClose: () => void) {
    const close = el("button", { type: "button", ariaLabel: "ปิดร้าน" }, "✕");
    close.onclick = () => this.close();
    this.node = el("section", { className: "window shop", ariaLabel: "ร้านพ่อค้า", hidden: true }, el("header", {}, el("h2", {}, "ร้านพ่อค้า"), close), this.body);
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
    this.onClose();
  }

  /** ชื่อและภาพอาวุธตามอาชีพ */
  setJob(job: Job): void {
    if (job === this.job) return;
    this.job = job;
    this.draw();
  }

  update(bag: BagEvent): void {
    this.bag = bag;
    this.draw();
  }

  setLevel(level: number): void {
    if (level === this.level) return;
    this.level = level;
    this.draw();
  }

  private draw(): void {
    const { bag } = this;
    if (!this.isOpen || !bag) return;
    const button = (text: string, can: boolean, action: ShopAction, label = text) => {
      const node = el("button", { type: "button", disabled: !can, ariaLabel: label }, text);
      node.onclick = () => this.trade(action);
      return node;
    };
    const potions = (count: 1 | 5) => button(`${count} ขวด`, bag.gold >= POTION.price * count && bag.potions + count <= MAX_POTIONS, { do: "buyPotions", count }, `ซื้อยา ${count} ขวด ${POTION.price * count} ทอง`);
    const junk = bag.items.filter((item) => !item.on && item.rarity === "common");
    const total = junk.reduce((sum, item) => sum + sellPrice(item), 0);
    const full = bag.items.filter((item) => !item.on).length >= BAG_SIZE;
    this.body.replaceChildren(
      el("article", {}, iconImage("potion"), el("div", {}, el("strong", {}, `ยา ขวดละ ${POTION.price} ทอง`), el("small", {}, `ฟื้น HP ${POTION.heal * 100}%  มี ${bag.potions}/${MAX_POTIONS} ขวด`)), potions(1), potions(5)),
      ...shopStock(this.level, this.job).map((stock) => {
        const price = buyPrice(stock.level);
        const title = `${itemName(stock, this.job)} Lv.${stock.level}`;
        return el("article", {}, iconImage(itemIcon(stock, this.job)), el("div", {}, el("strong", {}, title), el("small", {}, statSummary(stock))),
          button(`${formatNumber(price)} ทอง`, bag.gold >= price && !full, { do: "buy", slot: stock.slot }, `ซื้อ ${title} ${price} ทอง`));
      }),
      el("p", { className: "hint" }, full ? "กระเป๋าเต็ม ขายของก่อนจึงซื้อเพิ่มได้" : "กดของในกระเป๋าเพื่อขายทีละชิ้น"),
      button(`ขายของธรรมดาทั้งหมด ${junk.length} ชิ้น ได้ ${formatNumber(total)} ทอง`, junk.length > 0, { do: "sellCommon" }),
    );
  }
}
