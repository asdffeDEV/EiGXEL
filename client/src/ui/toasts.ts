import { type LootEvent, itemIcon } from "@mmo/shared";
import { el } from "./dom.ts";
import { iconImage } from "./itemView.ts";
import { lootText } from "./itemText.ts";

const SHOW_MS = 4000;
const MAX = 4;

/** ป้ายได้ของ คลิกทะลุได้ */
export class Toasts {
  private readonly node = el("div", { className: "toasts", role: "status" });

  constructor(root: HTMLElement) { root.append(this.node); }

  show(event: LootEvent): void {
    for (const { text, item, rarity } of lootText(event)) {
      const toast = el("p", { className: rarity ?? "" }, ...(item ? [iconImage(itemIcon(item))] : []), text);
      this.node.append(toast);
      while (this.node.childElementCount > MAX) this.node.firstElementChild!.remove();
      setTimeout(() => toast.remove(), SHOW_MS);
    }
  }
}
