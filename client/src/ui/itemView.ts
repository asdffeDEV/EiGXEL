import { type Item, type Job, itemIcon } from "@mmo/shared";
import { el } from "./dom.ts";
import { compareRows, itemTitle } from "./itemText.ts";

export const iconImage = (name: string): HTMLImageElement => el("img", { src: `/art/items/${name}.png`, alt: "", width: 32, height: 32, draggable: false });

/** ชื่อ ความหายาก และค่าพลังของของหนึ่งชิ้น เทียบกับชิ้นที่ใส่อยู่ถ้าให้มา */
export function itemDetail(item: Item, job: Job, worn?: Item): HTMLElement {
  const rows = compareRows(item, item.on ? item : worn).flatMap(({ name, value, diff, change }) => [
    el("dt", {}, name), el("dd", {}, value), el("dd", { className: diff > 0 ? "up" : diff < 0 ? "down" : "" }, change && `${diff > 0 ? "▲" : "▼"} ${change}`),
  ]);
  return el("div", { className: "item-detail" }, el("h3", { className: item.rarity }, itemTitle(item, job)), el("dl", {}, ...rows));
}

export function itemCell(item: Item, job: Job, selected: boolean, onSelect: () => void): HTMLButtonElement {
  const title = itemTitle(item, job);
  const button = el("button", { type: "button", className: `cell ${item.rarity}`, title, ariaLabel: title + (item.on ? " ใส่อยู่" : ""), ariaPressed: String(selected) },
    iconImage(itemIcon(item, job)));
  button.onclick = onSelect;
  return button;
}
