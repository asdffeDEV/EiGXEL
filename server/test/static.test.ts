import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { expect, it } from "vitest";
import { configureExpress } from "../src/app.ts";
import type { Accounts } from "../src/auth/accounts.ts";

it("เสิร์ฟหน้าเว็บโดยแคชเฉพาะไฟล์ที่ชื่อมี hash", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mmo-web-"));
  await mkdir(join(dir, "assets"));
  await mkdir(join(dir, "art"));
  await writeFile(join(dir, "index.html"), "<title>เกม</title>");
  await writeFile(join(dir, "assets", "main-abc.js"), "1");
  await writeFile(join(dir, "art", "town.png"), "1");
  const app = express();
  configureExpress(app, { accounts: {} as Accounts, production: true, isReady: () => true, enter: async () => "town", webDir: dir });
  const http = createServer(app).listen(0);
  await new Promise((r) => http.once("listening", r));
  const get = (path: string) => fetch(`http://127.0.0.1:${(http.address() as AddressInfo).port}${path}`);
  try {
    const page = await get("/");
    expect(await page.text()).toContain("เกม");
    expect(page.headers.get("cache-control")).toBe("no-cache");
    expect((await get("/assets/main-abc.js")).headers.get("cache-control")).toContain("max-age=31536000");
    expect((await get("/art/town.png")).headers.get("cache-control")).toBe("no-cache");
    expect((await get("/api/nothing")).status).toBe(404);
  } finally {
    http.close();
    await rm(dir, { recursive: true });
  }
});
