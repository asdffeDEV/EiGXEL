import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, expect, it } from "vitest";
import { configureExpress } from "../src/app.ts";
import { Accounts } from "../src/auth/accounts.ts";
import { RateLimiter } from "../src/auth/rateLimit.ts";
import { readSessionCookie } from "../src/auth/routes.ts";
import { useTestDb } from "./testDb.ts";

const t = useTestDb();
let http: Server;
let base: string;
let ready: boolean;

async function serve(production: boolean) {
  const app = express();
  configureExpress(app, { accounts: new Accounts(t.db), production, isReady: () => ready, enter: async () => "town" });
  http = createServer(app).listen(0);
  await new Promise((r) => http.once("listening", r));
  base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
}
beforeEach(() => { ready = true; return serve(false); });
afterEach(() => new Promise((r) => http.close(r)));

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const cookieOf = (r: Response) => r.headers.get("set-cookie")!.split(";")[0]!;
const PW = "password1";

it("สมัคร ดูตัวเอง แล้วออกจากระบบ", async () => {
  const created = await post("/api/register", { username: "nari", password: PW });
  expect(created.status).toBe(201);
  expect(await created.json()).toEqual({ username: "nari", isAdmin: false });
  const setCookie = created.headers.get("set-cookie")!;
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie).toContain("SameSite=Lax");
  expect(setCookie).toContain("Max-Age=2592000");
  const cookie = cookieOf(created);
  expect((await fetch(`${base}/api/me`, { headers: { cookie } })).status).toBe(200);
  expect((await post("/api/logout", {}, { cookie })).status).toBe(204);
  expect((await fetch(`${base}/api/me`, { headers: { cookie } })).status).toBe(401);
});

it("cookie เป็น Secure เมื่อ production", async () => {
  await new Promise((r) => http.close(r));
  await serve(true);
  const created = await post("/api/register", { username: "nari", password: PW });
  expect(created.headers.get("set-cookie")).toContain("Secure");
});

it("สถานะผิดพลาดถูกต้องและมีข้อความไทย", async () => {
  await post("/api/register", { username: "nari", password: PW });
  const taken = await post("/api/register", { username: "nari", password: PW });
  expect(taken.status).toBe(409);
  expect(((await taken.json()) as { error: string }).error).toMatch(/[ก-๙]/);
  expect((await post("/api/register", { username: 5 })).status).toBe(400);
  expect((await post("/api/login", { username: "nari", password: "wrongpass" })).status).toBe(401);
  const broken = await fetch(`${base}/api/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  expect(broken.status).toBe(400);
  expect((await post("/api/password", { current: PW, next: "newpassword" })).status).toBe(401);
});

it("เปลี่ยนรหัสผ่านได้", async () => {
  const cookie = cookieOf(await post("/api/register", { username: "nari", password: PW }));
  expect((await post("/api/password", { current: PW, next: "newpassword" }, { cookie })).status).toBe(204);
  expect((await post("/api/login", { username: "nari", password: "newpassword" })).status).toBe(200);
});

it("ล็อกอินผิดครั้งที่ 21 ถูกจำกัด แต่ล็อกอินถูกไม่กินโควตา", async () => {
  await post("/api/register", { username: "nari", password: PW });
  for (let i = 0; i < 3; i++) await post("/api/login", { username: "nari", password: PW });
  const statuses = (await Promise.all(Array.from({ length: 21 }, () =>
    post("/api/login", { username: "nari", password: "wrongpass" })))).map((r) => r.status);
  expect(statuses.filter((s) => s === 401)).toHaveLength(20);
  expect(statuses.filter((s) => s === 429)).toHaveLength(1);
});

it("ล็อกอินสำเร็จรัวๆ ก็มีเพดาน 60 ครั้งต่อ 15 นาที", async () => {
  await post("/api/register", { username: "nari", password: PW });
  const statuses: number[] = [];
  for (let i = 0; i < 60; i++) statuses.push((await post("/api/login", { username: "nari", password: PW })).status);
  expect(statuses.filter((s) => s === 200)).toHaveLength(59); // การสมัครนับเป็นครั้งแรก
  expect(statuses.at(-1)).toBe(429);
});

it("สมัครสำเร็จได้ 5 บัญชีต่อชั่วโมงต่อ IP", async () => {
  await new Promise((r) => http.close(r));
  await serve(true);
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await post("/api/register", { username: `user${i}`, password: PW })).status);
  expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
});

it("healthz บอกว่ายังไม่พร้อมจนกว่าโลกจะเปิด", async () => {
  ready = false;
  expect((await fetch(`${base}/healthz`)).status).toBe(503);
  ready = true;
  expect(await (await fetch(`${base}/healthz`)).json()).toEqual({ ok: true });
});

it("อ่าน cookie sid จาก header", () => {
  expect(readSessionCookie("a=1; sid=abc; b=2")).toBe("abc");
  expect(readSessionCookie("xsid=abc")).toBeUndefined();
  expect(readSessionCookie(null)).toBeUndefined();
});

it("RateLimiter ปล่อยใหม่เมื่อหมดเวลา", () => {
  let now = 0;
  const limiter = new RateLimiter(1, 1000, () => now);
  expect([limiter.hit("a"), limiter.hit("a"), limiter.hit("b")]).toEqual([true, false, true]);
  now = 1001;
  expect(limiter.hit("a")).toBe(true);
  expect(limiter.size).toBe(1);
});
