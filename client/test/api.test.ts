import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, waitForServer } from "../src/net/api.ts";

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal("fetch", fetchMock.mockReset()); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("me คืน null เมื่อยังไม่ล็อกอิน", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 401 }));
  expect(await api.me()).toBeNull();
});

it("ส่งต่อข้อความผิดพลาดจากเซิร์ฟเวอร์", async () => {
  fetchMock.mockResolvedValue(Response.json({ error: "ชื่อนี้มีคนใช้แล้ว" }, { status: 409 }));
  await expect(api.register("nari", "password1")).rejects.toThrow("ชื่อนี้มีคนใช้แล้ว");
});

it("เซิร์ฟเวอร์ที่ตอบไม่ใช่ JSON ได้ข้อความไทยทั่วไป", async () => {
  fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }));
  await expect(api.login("nari", "password1")).rejects.toThrow("ติดต่อเซิร์ฟเวอร์ไม่ได้");
});

it("รอเซิร์ฟเวอร์ตื่น ลองใหม่เรื่อยๆ และแจ้งเมื่อรอเกิน 2 วินาที", async () => {
  fetchMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValue(new Response("{}", { status: 200 }));
  const onWaiting = vi.fn();
  const done = waitForServer(onWaiting);
  await vi.advanceTimersByTimeAsync(1999);
  expect(onWaiting).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(5000);
  await done;
  expect(onWaiting).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it("เซิร์ฟเวอร์พร้อมอยู่แล้วไม่ขึ้นข้อความรอ", async () => {
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  const onWaiting = vi.fn();
  await waitForServer(onWaiting);
  await vi.advanceTimersByTimeAsync(5000);
  expect(onWaiting).not.toHaveBeenCalled();
});

it("ถามพื้นที่ก่อนเข้า และเซสชันหมดอายุได้ error รหัส 401", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ zone: "field" }));
  expect(await api.enter()).toBe("field");
  fetchMock.mockResolvedValueOnce(Response.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 }));
  await expect(api.enter()).rejects.toMatchObject({ code: 401 });
});
