import { type Browser, type Page, expect, test } from "@playwright/test";

type Position = { x: number; y: number };
const position = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game?: { serverPosition(): Position | undefined } }).__game?.serverPosition());

// ปิดหน้าของเทสต์ก่อนหน้า ไม่อย่างนั้นยังวาดเกมต่อและแย่ง CPU
test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((context) => context.close())); });

async function enter(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "สมัคร" }).click();
  await page.getByLabel("ชื่อ").fill(name);
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "สมัครและเข้าเกม" }).click();
  await expect.poll(() => position(page)).toBeTruthy();
  return page;
}
async function say(page: Page, text: string) {
  await page.keyboard.press("Enter");
  await page.getByLabel("ข้อความแชต").fill(text);
  await page.keyboard.press("Enter");
}

test("สองคนแชตกัน และข้อความเป็นข้อความล้วน", async ({ browser }) => {
  const [a, b] = await Promise.all([enter(browser, "อาทิตย์"), enter(browser, "bob")]);
  await expect(a.getByText(/ออนไลน์ [2-9] คน/)).toBeVisible();
  await say(a, "สวัสดี");
  await expect(b.getByRole("log")).toContainText("อาทิตย์: สวัสดี");
  await a.waitForTimeout(1100);
  const html = "<img src=x onerror=alert(1)>";
  await say(a, html);
  await expect(b.getByRole("log")).toContainText(html);
  await expect(b.getByRole("log").locator("img")).toHaveCount(0);
});

test("พิมพ์แชตแล้วตัวไม่เดิน เดินแล้วรีเฟรชยังอยู่ที่เดิม", async ({ browser }) => {
  const page = await enter(browser, "walker");
  const start = (await position(page))!;
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("ข้อความแชต")).toBeFocused();
  for (const key of ["KeyW", "KeyA", "KeyD"]) { await page.keyboard.down(key); await page.waitForTimeout(200); await page.keyboard.up(key); }
  expect(await position(page)).toEqual(start);
  await page.keyboard.press("Escape");

  await page.keyboard.down("KeyD");
  await expect.poll(async () => (await position(page))!.x).toBeGreaterThan(start.x + 30);
  await page.keyboard.up("KeyD");
  await page.waitForTimeout(500);
  const before = (await position(page))!;
  await page.reload();
  await expect.poll(() => position(page)).toBeTruthy();
  const after = (await position(page))!;
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThanOrEqual(4);
});

test("เปิดแท็บซ้อน แท็บเก่าหยุดและกลับมาเล่นได้", async ({ browser }) => {
  const first = await enter(browser, "twotabs");
  const second = await first.context().newPage();
  await second.goto("/");
  await expect.poll(() => position(second)).toBeTruthy();
  await expect(first.getByText("บัญชีนี้ถูกเปิดจากที่อื่น")).toBeVisible();
  await first.getByRole("button", { name: "เล่นที่นี่" }).click();
  await expect(second.getByText("บัญชีนี้ถูกเปิดจากที่อื่น")).toBeVisible();
  await expect(first.getByText("บัญชีนี้ถูกเปิดจากที่อื่น")).toBeHidden();
});

test("เปลี่ยนรหัสผ่าน ออกจากระบบ แล้วเข้าใหม่", async ({ browser }) => {
  const page = await enter(browser, "settings");
  await page.getByRole("button", { name: "ตั้งค่า" }).click();
  await page.getByLabel("รหัสผ่านปัจจุบัน").fill("password1");
  await page.getByLabel("รหัสผ่านใหม่").fill("password2");
  await page.getByRole("button", { name: "เปลี่ยนรหัสผ่าน" }).click();
  await expect(page.getByText("เปลี่ยนรหัสผ่านแล้ว")).toBeVisible();
  await page.getByRole("button", { name: "ออกจากระบบ" }).click();
  await page.getByLabel("ชื่อ").fill("settings");
  await page.getByLabel("รหัสผ่าน").fill("password2");
  await page.getByRole("button", { name: "เข้าเกม" }).click();
  await expect.poll(() => position(page)).toBeTruthy();
});

test("ภาพโหลดไม่สำเร็จ บอกผู้เล่นและลองใหม่จนเข้าเกมได้", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  let blocked = true;
  await page.route("**/art/knight/body.png", (route) => (blocked ? route.abort() : route.continue()));
  await page.goto("/");
  await page.getByRole("button", { name: "สมัคร" }).click();
  await page.getByLabel("ชื่อ").fill("noart");
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "สมัครและเข้าเกม" }).click();
  await expect(page.getByText("โหลดภาพไม่สำเร็จ")).toBeVisible();
  // เน็ตยังไม่กลับตอนครบเวลาลองใหม่: ต้องรอในหน้าเกม ไม่ใช่เด้งไปหน้า error ของเบราว์เซอร์
  await page.context().setOffline(true);
  await page.waitForTimeout(6000);
  await expect(page.getByText("โหลดภาพไม่สำเร็จ")).toBeVisible();
  await page.context().setOffline(false);
  blocked = false;
  await expect.poll(() => position(page)).toBeTruthy();
});

test("ปรับความสว่างแล้วจำไว้หลังรีเฟรช", async ({ browser }) => {
  const page = await enter(browser, "lamp");
  await page.getByRole("button", { name: "ตั้งค่า" }).click();
  await expect(page.getByLabel("ความสว่าง")).toHaveValue("50");
  await page.getByLabel("ความสว่าง").fill("80");
  await page.reload();
  await expect.poll(() => position(page)).toBeTruthy();
  await page.getByRole("button", { name: "ตั้งค่า" }).click();
  await expect(page.getByLabel("ความสว่าง")).toHaveValue("80");
});

test("อ่านเครดิตภาพได้โดยไม่ต้องล็อกอิน", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "เครดิตภาพ" }).click();
  const credits = page.getByRole("dialog", { name: "เครดิตภาพ" });
  await expect(credits).toContainText("Lanea Zimmerman");
  await expect(credits).toContainText("CC-BY-SA 3.0");
  await page.keyboard.press("Escape");
  await expect(credits).toHaveCount(0);
  await expect(page.getByLabel("ชื่อ")).toBeVisible();
});

test("ภาพโหลดช้า บอกผู้เล่นว่ากำลังโหลด", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/art/knight/body.png", async (route) => { await held; await route.continue(); });
  await page.goto("/");
  await page.getByRole("button", { name: "สมัคร" }).click();
  await page.getByLabel("ชื่อ").fill("slowart");
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "สมัครและเข้าเกม" }).click();
  await expect(page.getByText("กำลังโหลดภาพ")).toBeVisible();
  release();
  await expect.poll(() => position(page)).toBeTruthy();
  await expect(page.getByText("กำลังโหลดภาพ")).toBeHidden();
});

/** เดินจนเงื่อนไขเป็นจริง */
async function walk(page: Page, key: string, done: (p: Position) => boolean) {
  await page.keyboard.down(key);
  await expect.poll(async () => done((await position(page)) ?? { x: NaN, y: NaN }), { intervals: [50], timeout: 20_000 }).toBe(true);
  await page.keyboard.up(key);
}
async function goToField(page: Page) {
  await walk(page, "KeyA", (p) => p.x < 352);
  await walk(page, "KeyW", (p) => p.y < 336);
  await walk(page, "KeyA", (p) => p.x < 132);
  await walk(page, "KeyW", (p) => p.y < 215);
  await page.keyboard.press("KeyE");
  await expect(page.locator(".hud strong")).toHaveText("ทุ่งรอบเมือง");
}

test("กด E ที่ประตูไปทุ่ง รีเฟรชแล้วยังอยู่ทุ่ง และกลับเมืองได้", async ({ browser }) => {
  const page = await enter(browser, "ranger");
  await goToField(page);
  await expect.poll(() => position(page)).toBeTruthy();
  await page.reload();
  await expect(page.locator(".hud strong")).toHaveText("ทุ่งรอบเมือง");
  await expect.poll(() => position(page)).toBeTruthy();
  await page.keyboard.press("KeyE");
  await expect(page.locator(".hud strong")).toHaveText("เมืองปราสาทหมอก");
  await expect.poll(() => position(page)).toBeTruthy();
});
