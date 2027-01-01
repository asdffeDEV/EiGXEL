import { type Browser, type Page, expect, test } from "@playwright/test";
import { startRenderProxy } from "./renderProxy.ts";

type Position = { x: number; y: number };
const position = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game?: { serverPosition(): Position | undefined } }).__game?.serverPosition())
    .catch((error: Error) => {
      // เกมโหลดหน้าใหม่เองได้ ถ้าถามตรงจังหวะนั้นถือว่ายังไม่พร้อม
      if (error.message.includes("Execution context was destroyed")) return undefined;
      throw error;
    });

// ปิดหน้าของเทสต์ก่อนหน้า ไม่อย่างนั้นยังวาดเกมต่อและแย่ง CPU
test.afterEach(async ({ browser }) => { await Promise.all(browser.contexts().map((context) => context.close())); });

/** ตัวละครใหม่เจอหน้าเลือกอาชีพเสมอ choosing = ปล่อยค้างไว้ให้เทสต์เลือกเอง */
async function enter(browser: Browser, name: string, url = "/", choosing = false): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  await page.getByRole("button", { name: "สมัคร" }).click();
  await page.getByLabel("ชื่อ").fill(name);
  await page.getByLabel("รหัสผ่าน").fill("password1");
  await page.getByRole("button", { name: "สมัครและเข้าเกม" }).click();
  await expect.poll(() => position(page)).toBeTruthy();
  if (!choosing) await page.getByRole("button", { name: "ไว้ทีหลัง" }).click();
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

/**
 * mayDie = ตายกลางทางได้ กลับถึงเมืองแล้วเลิกเดิน
 * เดินจนข้ามเส้น ปล่อยปุ่มจากในหน้าเกม เพราะเครื่องช้าสั่งจากข้างนอกไม่ทันจนเดินเลยประตู
 */
async function walk(page: Page, key: "KeyW" | "KeyA" | "KeyS" | "KeyD", limit: number, mayDie = false) {
  await page.evaluate(([key, limit, mayDie]) => new Promise<void>((resolve, reject) => {
    const game = (window as unknown as { __game: { room: { name: string }; serverPosition(): Position | undefined } }).__game;
    const press = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: key }));
    const started = performance.now();
    press("keydown");
    const timer = setInterval(() => {
      const here = game.serverPosition()?.[key === "KeyW" || key === "KeyS" ? "y" : "x"];
      const late = performance.now() - started > 20_000;
      const home = mayDie && game.room.name === "town";
      const arrived = home || here !== undefined && (key === "KeyD" || key === "KeyS" ? here >= limit : here < limit);
      if (!arrived && !late) return;
      clearInterval(timer);
      press("keyup");
      if (late) reject(new Error(`เดิน ${key} ไม่ถึง ${limit} หยุดที่ ${here}`)); else resolve();
    }, 20);
  }), [key, limit, mayDie] as const);
}
async function goToField(page: Page) {
  await walk(page, "KeyA", 352);
  await walk(page, "KeyW", 342); // ระหว่างคบไฟสองต้น เผื่อเดินเลยตอนเครื่องช้า
  await walk(page, "KeyA", 156);
  await walk(page, "KeyW", 215);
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

test("หลังพร็อกซีแบบ Render ที่ไม่ส่งสัญญาณปิดต่อ ข้ามประตูและตายแล้วไปต่อได้เองโดยไม่ต้องรีเฟรช", async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const proxy = await startRenderProxy(Number(new URL(baseURL!).port));
  try {
    const page = await enter(browser, `render${test.info().repeatEachIndex}`, proxy.url);
    let loads = 0;
    page.on("load", () => loads++);
    await goToField(page);
    await expect.poll(() => position(page)).toBeTruthy();
    // ตามถนนที่ไม่มีต้นไม้ขวางไปค่ายก็อบลิน แล้วเข้าหาตัวใกล้สุด เลเวล 1 ยืนเฉยๆ ตายที่นั่น เครื่องช้าอาจตายเพราะหมาป่าก่อนถึง
    await walk(page, "KeyS", 480, true);
    await walk(page, "KeyD", 952, true); // เผื่อเดินเลยก่อนชนคบไฟที่ x 976
    await walk(page, "KeyS", 792, true);
    const zone = page.locator(".hud strong");
    const stuck = { x: 0, y: 0, turns: 0 };
    await expect(async () => {
      if ((await zone.textContent()) === "ทุ่งรอบเมือง") await approach(page, stuck, "goblin").catch(() => {}); // ตายระหว่างก้าว โลกกำลังเปลี่ยน
      expect(await zone.textContent()).toBe("เมืองปราสาทหมอก");
    }).toPass({ timeout: 45_000, intervals: [20] });
    await expect(page.locator(".overlay")).toBeHidden();
    await expect.poll(() => position(page)).toBeTruthy();
    expect(loads).toBe(0);
  } finally {
    proxy.stop();
  }
});

type Fight = { me: { x: number; y: number; xp: number; level: number; hp: number }; monsters: { x: number; y: number; kind: string; hp: number }[] };
const fight = (page: Page) => page.evaluate(() => {
  const { room } = (window as unknown as { __game: { room: { sessionId: string; state: any } } }).__game;
  const { x, y, xp, level, hp } = room.state.players.get(room.sessionId);
  return { me: { x, y, xp, level, hp }, monsters: [...room.state.monsters.values()].map((m: any) => ({ x: m.x, y: m.y, kind: m.kind, hp: m.hp })) } as Fight;
});
/** เดินเข้าหาสไลม์ที่ใกล้ที่สุดแล้วชี้เมาส์ไปที่มัน คืน true เมื่ออยู่ในระยะฟัน */
async function approach(page: Page, stuck: { x: number; y: number; turns: number }, kind = "slime"): Promise<boolean> {
  const { me, monsters } = await fight(page);
  const near = monsters.filter((m) => m.kind === kind).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]!;
  const [dx, dy] = [near.x - me.x, near.y - me.y];
  const away = Math.hypot(dx, dy);
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2 + (dx / away) * 100, height / 2 - 32 + (dy / away) * 100);
  // ติดต้นไม้ก็เบี่ยงออกข้าง
  stuck.turns = Math.hypot(me.x - stuck.x, me.y - stuck.y) < 1 ? stuck.turns + 1 : Math.max(0, stuck.turns - 1);
  [stuck.x, stuck.y] = [me.x, me.y];
  const [gx, gy] = stuck.turns > 3 ? [dy, -dx] : [dx, dy];
  const keys = away < 20 ? [] : [gx > 6 ? "KeyD" : gx < -6 ? "KeyA" : "", gy > 6 ? "KeyS" : gy < -6 ? "KeyW" : ""].filter(Boolean);
  for (const key of keys) await page.keyboard.down(key);
  await page.waitForTimeout(80);
  for (const key of keys) await page.keyboard.up(key);
  return away < 26;
}

test("ออกทุ่ง ฟันสไลม์จนตาย ได้ EXP รีเฟรชแล้ว EXP ยังอยู่ และเปิดแชตแล้วหยุดฟัน", async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await enter(browser, "slayer");
  await goToField(page);
  await expect.poll(async () => (await fight(page)).monsters.length).toBeGreaterThan(20);
  const xpBar = page.getByRole("meter", { name: "EXP" });
  await expect(xpBar).toHaveText("EXP 0 / 60");

  const attacking = () => page.evaluate(() => (window as unknown as { __game: { sentAim: { attacking: boolean } } }).__game.sentAim.attacking);
  const stuck = { x: 0, y: 0, turns: 0 };
  await expect.poll(() => approach(page, stuck), { intervals: [0], timeout: 40_000 }).toBe(true);
  await page.mouse.down();
  await expect.poll(attacking).toBe(true);
  await page.keyboard.press("Enter");
  await expect.poll(attacking).toBe(false);
  await page.keyboard.press("Escape");
  await page.mouse.up();

  // แท็บที่ซ่อนอยู่ไม่มีเฟรมใหม่ คำสั่งหยุดฟันต้องออกไปโดยไม่พึ่งการวาดภาพ
  await page.mouse.down();
  await expect.poll(attacking).toBe(true);
  await page.evaluate(() => {
    (window as unknown as { __game: { game: { loop: { sleep(): void } } } }).__game.game.loop.sleep();
    window.dispatchEvent(new Event("blur"));
  });
  expect(await attacking()).toBe(false);
  await page.evaluate(() => (window as unknown as { __game: { game: { loop: { wake(): void } } } }).__game.game.loop.wake());
  await page.mouse.up();

  await page.mouse.down();
  await expect.poll(async () => { await approach(page, stuck); return (await fight(page)).me.xp; }, { intervals: [0], timeout: 40_000 }).toBeGreaterThan(0);
  await page.mouse.up();
  const text = await xpBar.textContent();
  expect(text).not.toBe("EXP 0 / 60");
  await page.reload();
  await expect(xpBar).toHaveText(/EXP [1-9]/);
});

test("เปิดออโต้แล้วฆ่าสไลม์ได้โดยไม่กดเมาส์ หยุดเมื่อเปิดแชต และค่าพลังกับแผนที่ย่อเปิดปิดได้", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await enter(browser, "auto");
  const [stats, map] = [page.getByRole("region", { name: "ค่าพลัง" }), page.getByRole("img", { name: "แผนที่ย่อ" })];
  await page.keyboard.press("KeyC");
  await expect(stats).toContainText("พลังโจมตี12");
  await page.keyboard.press("Escape");
  await expect(stats).toBeHidden();
  await expect(map).toBeVisible();
  await page.keyboard.press("KeyM");
  await expect(map).toBeHidden();

  await goToField(page);
  await expect.poll(async () => (await fight(page)).monsters.length).toBeGreaterThan(20);
  const attacking = () => page.evaluate(() => (window as unknown as { __game: { sentAim: { attacking: boolean } } }).__game.sentAim.attacking);
  const auto = page.getByRole("button", { name: "ออโต้" });
  await page.keyboard.press("KeyF");
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  expect(await attacking()).toBe(false);
  const stuck = { x: 0, y: 0, turns: 0 };
  await expect.poll(async () => { await approach(page, stuck); return attacking(); }, { intervals: [0], timeout: 40_000 }).toBe(true);
  await page.keyboard.press("Enter");
  await expect.poll(attacking).toBe(false);
  await page.keyboard.press("Escape");
  await expect.poll(async () => { await approach(page, stuck); return (await fight(page)).me.xp; }, { intervals: [0], timeout: 40_000 }).toBeGreaterThan(0);

  await page.reload();
  await expect(auto).toHaveAttribute("aria-pressed", "true");
  await expect(map).toBeHidden();
  await page.keyboard.press("KeyM");
  await expect(map).toBeVisible();
});

test("สกิลไปทางหน้าตัวละคร ไม่ใช่ทางเมาส์", async ({ browser }) => {
  const page = await enter(browser, "facing");
  await page.evaluate(() => {
    const { room } = (window as unknown as { __game: { room: { send(type: string, body: unknown): void } } }).__game;
    const sent: number[] = Object.assign(window, { __skills: [] }).__skills;
    const send = room.send.bind(room);
    room.send = (type, body) => { if (type === "skill") sent.push((body as { angle: number }).angle); send(type, body); };
  });
  await page.mouse.move(790, 300);
  await walk(page, "KeyA", 370);
  await page.keyboard.press("Digit1");
  const angles = await page.evaluate(() => (window as unknown as { __skills: number[] }).__skills);
  expect(angles).toHaveLength(1);
  expect(Math.abs(angles[0]!)).toBeCloseTo(Math.PI, 5);
});

async function openShop(page: Page) {
  await walk(page, "KeyD", 488);
  await page.keyboard.press("KeyE");
  await expect(page.getByRole("region", { name: "ร้านพ่อค้า" })).toBeVisible();
}

test("ซื้อดาบจากพ่อค้า ใส่แล้วพลังโจมตีเพิ่ม ขายได้ และรีเฟรชแล้วของยังอยู่", async ({ browser }) => {
  const page = await enter(browser, "buyer");
  const [shop, bag, stats] = ["ร้านพ่อค้า", "กระเป๋า", "ค่าพลัง"].map((name) => page.getByRole("region", { name, exact: true }));
  await openShop(page);
  await shop!.getByRole("button", { name: /มีดสั้น/ }).click();
  await expect(bag!).toContainText("100 ทอง");
  await shop!.getByRole("button", { name: /เกราะหนัง/ }).click();
  await expect(bag!).toContainText("0 ทอง");
  await bag!.getByRole("button", { name: /มีดสั้น/ }).click();
  await bag!.getByRole("button", { name: "ใส่", exact: true }).click();
  await bag!.getByRole("button", { name: /เกราะหนัง/ }).click();
  await bag!.getByRole("button", { name: /^ขาย 8 ทอง/ }).click();
  await expect(bag!).toContainText("8 ทอง");
  // เดินออกจากร้านแล้วร้านปิดเอง
  await walk(page, "KeyA", 420);
  await expect(shop!).toBeHidden();
  await page.reload();
  await expect.poll(() => position(page)).toBeTruthy();
  await page.keyboard.press("KeyC");
  await expect(stats!).toContainText("พลังโจมตี16");
  await page.keyboard.press("KeyI");
  await expect(bag!).toContainText("8 ทอง");
  await expect(bag!.getByRole("button", { name: /มีดสั้น.*ใส่อยู่/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(bag!).toBeHidden();
});

test("ดื่มยาแล้ว HP เพิ่มและจำนวนยาลด กระเป๋าเปิดปิดด้วย I", async ({ browser }) => {
  const page = await enter(browser, "drinker");
  const bag = page.getByRole("region", { name: "กระเป๋า", exact: true });
  const potion = page.getByRole("button", { name: /^Q.*ยา/ });
  await expect(potion).toContainText("3 ขวด");
  await page.keyboard.press("KeyQ");
  await openShop(page);
  await page.getByRole("region", { name: "ร้านพ่อค้า" }).getByRole("button", { name: /เกราะหนัง/ }).click();
  // ใส่เกราะแล้ว HP สูงสุดเพิ่ม เลือดจึงไม่เต็มชั่วครู่
  await expect(async () => {
    await bag.getByRole("button", { name: /เกราะหนัง/ }).click();
    const wear = bag.getByRole("button", { name: "ใส่", exact: true });
    if (!(await wear.isVisible())) await bag.getByRole("button", { name: "ถอด", exact: true }).click();
    await wear.click();
    await page.keyboard.press("KeyQ");
    await expect(potion).toContainText("2 ขวด", { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole("meter", { name: "HP" })).toContainText("HP 136 / 136");
  await page.keyboard.press("KeyI");
  await expect(bag).toBeHidden();
  await page.keyboard.press("KeyI");
  await expect(bag).toBeVisible();
});

test("กระเป๋าไม่ขายของตำนานจากดับเบิลคลิก ไม่กลืนคลิกตอนทองเข้า และบอกเมื่อเต็ม", async ({ browser }) => {
  const page = await enter(browser, "careful");
  await openShop(page);
  const [shop, bag] = ["ร้านพ่อค้า", "กระเป๋า"].map((name) => page.getByRole("region", { name, exact: true }));
  await page.evaluate(() => {
    const { room } = (window as unknown as { __game: { room: { send(type: string, body: unknown): void } } }).__game;
    const sent: unknown[] = Object.assign(window, { __sent: [] }).__sent;
    const send = room.send.bind(room);
    room.send = (type, body) => { if (type === "item" || type === "shop") sent.push(body); else send(type, body); };
  });
  const sent = () => page.evaluate(() => (window as unknown as { __sent: unknown[] }).__sent);
  // ส่งกระเป๋าเข้าตัวรับจริงของหน้าเว็บ แทนการรอของตำนานดรอป
  const receive = (gold: number, loose: number, job?: string) => page.evaluate(({ gold, loose, job }) => {
    const { room, stats } = (window as unknown as { __game: { room: { onMessageHandlers: { events: Record<string, ((body: unknown) => void)[]> } }; stats: unknown } }).__game;
    const item = (id: string, on: boolean) => ({ id, slot: "weapon", level: 7, rarity: "legendary", stats: { atk: 15 }, on, ...(!on && job && { job }) });
    const items = [item("worn", true), ...Array.from({ length: loose! }, (_, i) => item(`i${i}`, false))];
    for (const handler of room.onMessageHandlers.events.bag!) handler({ gold, potions: 3, items, stats });
  }, { gold, loose, job });

  await receive(900, 1);
  await bag!.locator(".cells button").first().click();
  await bag!.getByRole("button", { name: /^ขาย/ }).dblclick();
  expect(await sent()).toEqual([]);
  await page.waitForTimeout(600);
  await bag!.getByRole("button", { name: /^กดอีกครั้งเพื่อขาย/ }).click();
  expect(await sent()).toEqual([{ do: "sell", id: "i0" }]);

  const wear = (await bag!.getByRole("button", { name: "ใส่", exact: true }).boundingBox())!;
  await page.mouse.move(wear.x + 10, wear.y + 10);
  await page.mouse.down();
  await receive(907, 1);
  await page.mouse.up();
  await expect(bag!).toContainText("907 ทอง");
  expect(await sent()).toHaveLength(2);

  // ธนูในกระเป๋านักดาบ: รู้ว่าเป็นของใคร ใส่ไม่ได้ แต่ขายได้
  await receive(907, 1, "archer");
  await expect(bag!.getByRole("button", { name: "ธนูสายฟ้า Lv.7 (ตำนาน) สำหรับนักธนู" })).toBeVisible();
  await expect(bag!.getByText("สำหรับนักธนู", { exact: true })).toBeVisible();
  await expect(bag!.getByRole("button", { name: "อาชีพนี้ใส่ไม่ได้" })).toBeDisabled();
  await expect(bag!.getByRole("button", { name: /ขาย .* ทอง$/ })).toBeEnabled();

  await receive(907, 24);
  await expect(shop!.getByRole("button", { name: /^ซื้อ มีดสั้น/ })).toBeDisabled();
  await expect(shop!).toContainText("กระเป๋าเต็ม");
  await bag!.locator(".worn button").click();
  await expect(bag!.getByRole("button", { name: "กระเป๋าเต็ม ถอดไม่ได้" })).toBeDisabled();
});

test("เลือกนักธนู ยิงสไลม์จากระยะไกลจนได้ EXP รีเฟรชแล้วยังเป็นนักธนู", async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await enter(browser, "robin", "/", true);
  const chooser = page.getByRole("region", { name: "เลือกอาชีพ" });
  const skill = page.getByRole("button", { name: /^1.*ยิงทะลุ/ });
  // ดับเบิลคลิกต้องยังไม่เลือกให้ เพราะเปลี่ยนเองไม่ได้
  await chooser.getByRole("button", { name: "เลือกนักธนู" }).dblclick();
  await page.waitForTimeout(600);
  await expect(skill).toBeHidden();
  // Enter คือเปิดแชต ต้องไม่กลายเป็นกดยืนยันปุ่มที่เพิ่งคลิก
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("ข้อความแชต")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(skill).toBeHidden();
  await chooser.getByRole("button", { name: "ยืนยันเป็นนักธนู" }).click();
  await expect(chooser).toBeHidden();
  await expect(skill).toBeVisible();
  await expect(page.getByRole("button", { name: "เลือกอาชีพ", exact: true })).toBeHidden();

  await goToField(page);
  await expect.poll(async () => (await fight(page)).monsters.length).toBeGreaterThan(20);
  const attacking = () => page.evaluate(() => (window as unknown as { __game: { sentAim: { attacking: boolean } } }).__game.sentAim.attacking);
  await page.keyboard.press("KeyF");
  const stuck = { x: 0, y: 0, turns: 0 };
  let farthest = 0;
  await expect.poll(async () => {
    const { me, monsters } = await fight(page);
    if (await attacking()) farthest = Math.max(farthest, Math.min(...monsters.map((m) => Math.hypot(m.x - me.x, m.y - me.y))));
    else await approach(page, stuck);
    return me.xp;
  }, { intervals: [50], timeout: 60_000 }).toBeGreaterThan(0);
  expect(farthest).toBeGreaterThan(50);
  await page.reload();
  await expect(skill).toBeVisible();
});

test("ยังไม่เลือกอาชีพ: เปิดหน้าเลือกจากแถบบนได้ในเมือง ในทุ่งบอกให้กลับเมือง", async ({ browser }) => {
  const page = await enter(browser, "later");
  const chooser = page.getByRole("region", { name: "เลือกอาชีพ" });
  const open = page.getByRole("button", { name: "เลือกอาชีพ", exact: true });
  await expect(chooser).toBeHidden();
  await page.reload();
  await expect(open).toBeVisible();
  await expect(chooser).toBeHidden();
  await open.click();
  await expect(chooser.getByRole("button", { name: "เลือกนักเวท" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(chooser).toBeHidden();
  await goToField(page);
  await open.click();
  await expect(page.getByText("กลับเมืองเพื่อเลือกอาชีพ")).toBeVisible();
  await expect(chooser).toBeHidden();
});

test("เลเวล 10 ตื่นพลังที่แท่น ใส่แต้ม แล้วรีเฟรชยังอยู่ และไม่ตื่นจากดับเบิลคลิกหรือ Enter", async ({ browser }) => {
  const page = await enter(browser, "awakener");
  const altar = page.getByRole("region", { name: "ตื่นพลัง", exact: true });
  const status = page.getByRole("region", { name: "สถานะตัวละคร" });
  await walk(page, "KeyA", 300);
  await walk(page, "KeyW", 326);
  await page.keyboard.press("KeyE");
  await expect(altar.getByRole("button", { name: "ต้องเลเวล 10 (ตอนนี้ 1)" })).toBeDisabled();
  await say(page, "/giveexp awakener 62510");
  await expect(status).toContainText("เลเวล 10");
  await altar.getByRole("button", { name: "นักเวท" }).click();
  await altar.getByRole("button", { name: "ตื่นพลัง", exact: true }).dblclick();
  await page.waitForTimeout(600);
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("ข้อความแชต")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toContainText("เลเวล 10");
  await altar.getByRole("button", { name: "กดอีกครั้งเพื่อเกิดใหม่เป็นนักเวท" }).click();
  await expect(status).toContainText("★1 เลเวล 1");
  await expect(page.getByRole("log")).toContainText("awakener ตื่นพลังครั้งที่ 1");
  await expect(altar).toContainText("แต้มเหลือ 1");
  await altar.getByRole("button", { name: "ใส่แต้ม ลูกไฟ" }).click();
  await expect(altar).toContainText("แต้มเหลือ 0");
  await expect(altar.getByRole("button", { name: "ใส่แต้ม HP" })).toBeDisabled();
  await page.reload();
  await expect(status).toContainText("★1 เลเวล 1");
  await page.keyboard.press("KeyE");
  await expect(altar).toContainText("แต้มเหลือ 0");
  await expect(altar).toContainText("ดาเมจ +10%");
  await page.keyboard.press("Escape");
  await expect(altar).toBeHidden();
});

test("ตีบวกที่ทั่ง ดับเบิลคลิกได้ขั้นเดียว รีเฟรชแล้วขั้นยังอยู่", async ({ browser }) => {
  const page = await enter(browser, "smith");
  const [shop, anvil] = ["ร้านพ่อค้า", "ตีบวก"].map((name) => page.getByRole("region", { name, exact: true }));
  await openShop(page);
  await shop!.getByRole("button", { name: /มีดสั้น/ }).click();
  await page.keyboard.press("Escape");
  // ซ้ายก่อนแล้วค่อยขึ้น เครื่องช้าเดินเลยก็ไปหยุดหน้าทั่ง
  await walk(page, "KeyA", 440);
  await walk(page, "KeyW", 310);
  await page.keyboard.press("KeyE");
  await anvil!.getByRole("button", { name: /^มีดสั้น/ }).click();
  await expect(anvil!).toContainText("100%");
  await anvil!.getByRole("button", { name: "ตีเป็น +1 20 ทอง" }).dblclick();
  await expect(anvil!).toContainText("ติด! +1");
  await expect(anvil!.getByRole("button", { name: "ตีเป็น +2 40 ทอง" })).toBeVisible();
  await expect(anvil!).toContainText("80 ทอง");
  await page.reload();
  await expect.poll(() => position(page)).toBeTruthy();
  await page.getByRole("button", { name: "ไว้ทีหลัง" }).click({ timeout: 3000 }).catch(() => {});
  await page.keyboard.press("KeyE");
  await expect(anvil!.getByRole("button", { name: /^มีดสั้น \+1 Lv.1/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(anvil!).toBeHidden();
});
