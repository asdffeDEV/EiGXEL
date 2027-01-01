import { type Item, type Job, canWear, itemIcon } from "@mmo/shared";
import { el } from "./dom.ts";
import { compareRows, itemTitle, ownerText } from "./itemText.ts";

export const iconImage = (name: string): HTMLImageElement => el("img", { src: `/art/items/${name}.png`, alt: "", width: 32, height: 32, draggable: false });

/** ชื่อ ความหายาก และค่าพลังของของหนึ่งชิ้น เทียบกับชิ้นที่ใส่อยู่ถ้าให้มา ชิ้นที่ใส่ไม่ได้ไม่ต้องเทียบ */
export function itemDetail(item: Item, job: Job, worn?: Item): HTMLElement {
  const fits = canWear(item, job);
  const owner = ownerText(item);
  const rows = compareRows(item, item.on || !fits ? item : worn).flatMap(({ name, value, diff, change }) => [
    el("dt", {}, name), el("dd", {}, value), el("dd", { className: diff > 0 ? "up" : diff < 0 ? "down" : "" }, change && `${diff > 0 ? "▲" : "▼"} ${change}`),
  ]);
  return el("div", { className: "item-detail" }, el("h3", { className: item.rarity }, itemTitle(item, job)), ...(owner ? [el("p", { className: fits ? "owner" : "owner unfit" }, owner)] : []), el("dl", {}, ...rows));
}

export function itemCell(item: Item, job: Job, selected: boolean, onSelect: () => void): HTMLButtonElement {
  const fits = canWear(item, job);
  const title = itemTitle(item, job) + (fits ? "" : ` ${ownerText(item)}`);
  const button = el("button", { type: "button", className: `cell ${item.rarity}${fits ? "" : " unfit"}`, title, ariaLabel: title + (item.on ? " ใส่อยู่" : ""), ariaPressed: String(selected) },
    iconImage(itemIcon(item, job)), ...(item.plus ? [el("small", {}, `+${item.plus}`)] : []));
  button.onclick = onSelect;
  return button;
}
