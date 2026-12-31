import type { Status } from "../net/connection.ts";
import { el } from "./dom.ts";

export const WAKING = "กำลังปลุกโลก... อาจใช้เวลาราว 1 นาที";

const MESSAGES: Record<Exclude<Status, "online">, { text: string; button?: string }> = {
  connecting: { text: "กำลังเข้าสู่โลก..." },
  reconnecting: { text: "การเชื่อมต่อหลุด กำลังต่อใหม่..." },
  travelling: { text: "กำลังเดินทาง..." },
  replaced: { text: "บัญชีนี้ถูกเปิดจากที่อื่น หรือรหัสผ่านถูกรีเซ็ต", button: "เล่นที่นี่" },
  idle: { text: "คุณพักไปนาน โลกเลยพักด้วย", button: "กลับเข้าเกม" },
  banned: { text: "บัญชีนี้ถูกระงับ" },
  signed_out: { text: "กรุณาเข้าสู่ระบบอีกครั้ง" },
};

export class Overlay {
  private readonly text = el("p");
  private readonly button = el("button", { type: "button", className: "primary" });
  private readonly node = el("div", { className: "screen overlay", role: "status" }, el("div", { className: "panel" }, this.text, this.button));

  constructor(root: HTMLElement, onAction: () => void) {
    this.button.onclick = onAction;
    this.node.hidden = true;
    root.append(this.node);
  }

  message(text: string, button?: string): void {
    this.text.textContent = text;
    this.button.textContent = button ?? "";
    this.button.hidden = !button;
    this.node.hidden = false;
    if (button) this.button.focus();
  }

  status(status: Status, detail?: string): void {
    if (status === "online") this.node.hidden = true;
    else this.message(detail ?? MESSAGES[status].text, MESSAGES[status].button);
  }

  hide(): void { this.node.hidden = true; }
}
