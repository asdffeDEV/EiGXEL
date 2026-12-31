import { api } from "../net/api.ts";
import { openCredits } from "./credits.ts";
import { el } from "./dom.ts";

/** เปิดหน้าต่างตั้งค่า จบเมื่อผู้เล่นปิด */
export function openSettings(root: HTMLElement, username: string, actions: {
  brightness: number;
  onBrightness: (value: number) => void;
  onLogout: () => Promise<void>;
}): Promise<void> {
  return new Promise((resolve) => {
    // ช่องชื่อที่ซ่อนไว้ช่วยให้ตัวจัดการรหัสผ่านรู้ว่าเป็นของบัญชีไหน
    const user = el("input", { name: "username", autocomplete: "username", value: username, hidden: true, readOnly: true });
    const current = el("input", { type: "password", autocomplete: "current-password", required: true, maxLength: 128 });
    const next = el("input", { type: "password", autocomplete: "new-password", required: true, minLength: 8, maxLength: 128 });
    const message = el("p", { role: "status" });
    const save = el("button", { type: "submit", className: "primary" }, "เปลี่ยนรหัสผ่าน");
    const logout = el("button", { type: "button" }, "ออกจากระบบ");
    const credits = el("button", { type: "button" }, "เครดิตภาพ");
    credits.onclick = () => void openCredits(root);
    const close = el("button", { type: "button" }, "กลับเข้าเกม");
    const brightness = el("input", { type: "range", min: "0", max: "100", step: "5", value: String(actions.brightness) });
    brightness.oninput = () => actions.onBrightness(Number(brightness.value));
    const form = el("form", { className: "panel" }, el("h2", {}, `ตั้งค่าบัญชี ${username}`), el("label", {}, "ความสว่าง", brightness), user,
      el("label", {}, "รหัสผ่านปัจจุบัน", current), el("label", {}, "รหัสผ่านใหม่", next), message, save, credits, logout, close);
    const screen = el("div", { className: "screen see-through", role: "dialog", ariaLabel: "ตั้งค่า" }, form);

    const say = (text: string, failed: boolean) => { message.textContent = text; message.className = failed ? "error" : ""; };
    form.onsubmit = async (event) => {
      event.preventDefault();
      save.disabled = true;
      try {
        await api.changePassword(current.value, next.value);
        form.reset();
        user.value = username;
        say("เปลี่ยนรหัสผ่านแล้ว", false);
      } catch (error) {
        say((error as Error).message, true);
      } finally {
        save.disabled = false;
      }
    };
    logout.onclick = () => { actions.onLogout().catch((error: Error) => say(error.message, true)); };
    const done = () => { screen.remove(); resolve(); };
    close.onclick = done;
    screen.addEventListener("keydown", (event) => { if (event.key === "Escape") done(); });
    root.append(screen);
    brightness.focus();
  });
}
