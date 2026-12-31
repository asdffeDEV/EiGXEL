import { TILE, ZONES } from "@mmo/shared";
import { beforeEach, expect, it } from "vitest";
import { Aim } from "../src/game/aim.ts";
import { screenToWorld } from "../src/game/camera.ts";

let canvas: EventTarget, page: EventTarget, aim: Aim;
beforeEach(() => { canvas = new EventTarget(); page = new EventTarget(); aim = new Aim(canvas, page); });
const fire = (target: EventTarget, type: string, extra = {}) =>
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { button: 0, buttons: 1, clientX: 0, clientY: 0, ...extra }));

it("กดซ้ายค้างคือฟัน ปล่อยที่ไหนก็หยุด ปุ่มขวาไม่ฟัน", () => {
  fire(canvas, "pointerdown", { button: 2, buttons: 2 });
  expect(aim.attacking).toBe(false);
  fire(canvas, "pointerdown");
  expect(aim.attacking).toBe(true);
  fire(page, "pointerup", { buttons: 0 });
  expect(aim.attacking).toBe(false);
});

it("เปิดแชตหรือตั้งค่า สลับหน้าต่าง หรือปล่อยเมาส์นอกจอ แล้วหยุดฟันทันที", () => {
  const stops = [
    () => { aim.enabled = false; },
    () => fire(page, "blur"),
    () => fire(page, "pointercancel"),
    () => fire(page, "pointermove", { buttons: 0 }),
  ];
  for (const stop of stops) {
    aim.enabled = true;
    fire(canvas, "pointerdown");
    expect(aim.attacking).toBe(true);
    stop();
    expect(aim.attacking).toBe(false);
  }
  aim.enabled = false;
  fire(canvas, "pointerdown");
  expect(aim.attacking).toBe(false);
  aim.enabled = true;
  expect(aim.attacking).toBe(false);
});

it("เล็งถูกทิศแม้กล้องชนขอบแผนที่", () => {
  const map = ZONES.town, camera = { width: 1280, height: 720, zoom: 4 };
  const middle = { x: (map.width * TILE) / 2, y: (map.height * TILE) / 2 };
  expect(screenToWorld({ x: 640, y: 360 }, middle, camera, map)).toEqual(middle);
  // มุมซ้ายบน กล้องหยุดที่ขอบ จุด (0, 0) ของจอคือ (0, 0) ของโลก
  const corner = { x: 20, y: 30 };
  expect(screenToWorld({ x: 0, y: 0 }, corner, camera, map)).toEqual({ x: 0, y: 0 });
  fire(page, "pointermove", { clientX: 80 + 400, clientY: 120, buttons: 0 });
  expect(aim.angleFrom(corner, corner, camera, map)).toBeCloseTo(0, 5);
  fire(page, "pointermove", { clientX: 80, clientY: 120 + 200, buttons: 0 });
  expect(aim.angleFrom(corner, corner, camera, map)).toBeCloseTo(Math.PI / 2, 5);
});

it("หยุดฟันแล้วแจ้งทันทีครั้งเดียว ไม่ต้องรอเฟรมถัดไป เพราะแท็บที่ซ่อนอยู่ไม่วาดภาพ", () => {
  let released = 0;
  aim.onRelease(() => { released++; });
  const stops = [
    () => fire(page, "blur"), () => fire(page, "visibilitychange"), () => fire(page, "pointerup", { buttons: 0 }), () => { aim.enabled = false; },
  ];
  stops.forEach((stop, i) => {
    fire(canvas, "pointerdown");
    stop();
    fire(page, "blur");
    expect(released).toBe(i + 1);
  });
});
