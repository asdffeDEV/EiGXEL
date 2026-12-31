import { type Me, api } from "../net/api.ts";
import { openCredits } from "./credits.ts";
import { el } from "./dom.ts";
import { GAME_NAME } from "./gameName.ts";

/** แสดงหน้าเข้าเกมจนกว่าจะล็อกอินหรือสมัครสำเร็จ */
export function showAuthScreen(root: HTMLElement): Promise<Me> {
  return new Promise((resolve) => {
    let mode: "login" | "register" = "login";
    const username = el("input", { name: "username", autocomplete: "username", required: true, minLength: 3, maxLength: 16 });
    const password = el("input", { name: "password", type: "password", required: true, minLength: 8, maxLength: 128 });
    const error = el("p", { className: "error", role: "alert" });
    const hint = el("p", { className: "hint" });
    const submit = el("button", { type: "submit", className: "primary" });
    const loginTab = el("button", { type: "button" }, "เข้าสู่ระบบ");
    const registerTab = el("button", { type: "button" }, "สมัคร");
    const form = el("form", { className: "panel" },
      el("h1", {}, GAME_NAME),
      el("div", { className: "tabs" }, loginTab, registerTab),
      el("label", {}, "ชื่อ", username),
      el("label", {}, "รหัสผ่าน", password),
      hint, error, submit);
    const credits = el("button", { type: "button", className: "credits-link" }, "เครดิตภาพ");
    credits.onclick = () => void openCredits(root);
    const screen = el("div", { className: "screen auth" }, form, credits);

    const setMode = (next: typeof mode) => {
      mode = next;
      const registering = mode === "register";
      loginTab.setAttribute("aria-pressed", String(!registering));
      registerTab.setAttribute("aria-pressed", String(registering));
      password.autocomplete = registering ? "new-password" : "current-password";
      submit.textContent = registering ? "สมัครและเข้าเกม" : "เข้าเกม";
      hint.textContent = registering
        ? "ชื่อ 3-16 ตัว (ไทย อังกฤษ ตัวเลข) รหัสผ่านอย่างน้อย 8 ตัว รุ่นนี้กู้รหัสผ่านเองไม่ได้ ถ้าลืมต้องให้ผู้ดูแลรีเซ็ต"
        : "";
      error.textContent = "";
    };
    loginTab.onclick = () => setMode("login");
    registerTab.onclick = () => setMode("register");
    form.onsubmit = async (event) => {
      event.preventDefault();
      submit.disabled = true;
      error.textContent = "";
      try {
        const me = await api[mode](username.value, password.value);
        screen.remove();
        resolve(me);
      } catch (e) {
        error.textContent = (e as Error).message;
      } finally {
        submit.disabled = false;
      }
    };

    setMode("login");
    root.append(screen);
    username.focus();
  });
}
