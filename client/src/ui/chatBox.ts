import { CHAT_MAX, type ChatEvent } from "@mmo/shared";
import { el } from "./dom.ts";

const MAX_LINES = 100;

/** Enter เปิดและส่ง, Esc ปิด */
export class ChatBox {
  /** ปิดไว้เมื่อหลุดหรือมีหน้าต่างอื่นเปิดอยู่ */
  available = false;
  private readonly log = el("div", { className: "chat-log", role: "log" });
  private readonly input = el("input", { maxLength: CHAT_MAX, autocomplete: "off", ariaLabel: "ข้อความแชต", placeholder: "Enter ส่ง / Esc ปิด" });
  private readonly form = el("form", { hidden: true }, this.input);

  constructor(root: HTMLElement, private readonly onSend: (text: string) => void, private readonly onTyping: (typing: boolean) => void) {
    root.append(el("section", { className: "chat", ariaLabel: "แชต" }, this.log, this.form));
    window.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing || !this.available || !this.form.hidden) return;
      if (event.target instanceof HTMLElement && event.target.closest("button, input")) return;
      event.preventDefault();
      this.open();
    });
    this.input.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key === "Escape") this.close();
      if (event.key !== "Enter") return;
      event.preventDefault();
      const text = this.input.value.trim();
      if (text) this.onSend(text);
      this.close();
    });
    this.input.addEventListener("blur", () => this.close());
  }

  add({ kind, from, text }: ChatEvent): void {
    const atBottom = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 40;
    this.log.append(kind === "player" ? el("p", {}, el("b", {}, `${from}: `), text) : el("p", { className: "system" }, text));
    while (this.log.childElementCount > MAX_LINES) this.log.firstElementChild!.remove();
    if (atBottom) this.log.scrollTop = this.log.scrollHeight;
  }

  close(): void {
    if (this.form.hidden) return;
    this.form.hidden = true;
    this.input.value = "";
    this.input.blur();
    this.onTyping(false);
  }

  private open(): void {
    this.form.hidden = false;
    this.input.focus();
    this.onTyping(true);
  }
}
