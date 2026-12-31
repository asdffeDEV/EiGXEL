import { el } from "./dom.ts";

export interface Credit {
  files: string[];
  pack: string;
  authors: string[];
  url: string;
  license: string;
  licenseUrl: string;
  changes: string;
}

/** หน้ารายชื่อผู้สร้างภาพ ซึ่งเป็นเงื่อนไขของสัญญาอนุญาต จบเมื่อผู้เล่นปิด */
export function openCredits(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const opener = document.activeElement as HTMLElement | null;
    const link = (text: string, href: string) => el("a", { href, target: "_blank", rel: "noopener" }, text);
    const list = el("div", { className: "credits-list", tabIndex: 0 }, "กำลังโหลด...");
    const close = el("button", { type: "button" }, "ปิด");
    const screen = el("div", { className: "screen credits", role: "dialog", ariaLabel: "เครดิตภาพ" },
      el("div", { className: "panel" }, el("h2", {}, "เครดิตภาพ"),
        el("p", { className: "hint" }, "ขอบคุณศิลปินทุกคนที่แบ่งปันผลงาน ภาพแต่ละชุดใช้ต่อได้ตามสัญญาที่ระบุ"), list, close));
    const done = () => { screen.remove(); opener?.focus(); resolve(); };
    close.onclick = done;
    screen.addEventListener("keydown", (event) => { if (event.key === "Escape") done(); });
    root.append(screen);
    close.focus();

    fetch("/art/credits.json").then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      const credits = await response.json() as Credit[];
      list.replaceChildren(...credits.map((c) => el("div", {}, el("strong", {}, link(c.pack, c.url)), el("br"),
        `โดย ${c.authors.join(", ")}`, el("br"), link(c.license, c.licenseUrl), ` · ${c.changes}`)));
    }).catch(() => { list.textContent = "โหลดเครดิตไม่สำเร็จ ลองใหม่อีกครั้ง"; });
  });
}
