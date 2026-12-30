import { beforeEach, expect, it } from "vitest";
import { Keyboard } from "../src/game/keyboard.ts";

let target: EventTarget;
let keyboard: Keyboard;
beforeEach(() => { target = new EventTarget(); keyboard = new Keyboard(target); });
const key = (type: "keydown" | "keyup", code: string, extra = {}) => target.dispatchEvent(Object.assign(new Event(type), { code, ...extra }));

it("เดินได้แม้เปิดแป้นพิมพ์ไทย", () => {
  key("keydown", "KeyW", { key: "ไ" });
  expect(keyboard.direction()).toEqual({ dx: 0, dy: -1 });
  key("keyup", "KeyW", { key: "ไ" });
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 0 });
});

it("กดเฉียงและกดสวนกัน", () => {
  key("keydown", "KeyD");
  key("keydown", "KeyS");
  expect(keyboard.direction()).toEqual({ dx: 1, dy: 1 });
  key("keydown", "KeyA");
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 1 });
});

it("สลับหน้าต่างแล้วหยุดเดิน", () => {
  key("keydown", "KeyD");
  target.dispatchEvent(new Event("blur"));
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 0 });
});

it("ปิดไว้ขณะพิมพ์แชต และปุ่มที่ค้างอยู่ไม่กลับมาเดินเอง", () => {
  key("keydown", "KeyD");
  keyboard.enabled = false;
  key("keydown", "KeyW");
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 0 });
  keyboard.enabled = true;
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 0 });
});

it("Ctrl+S หรือ Ctrl+D ของเบราว์เซอร์ไม่ทำให้เดิน", () => {
  key("keydown", "KeyD", { ctrlKey: true });
  expect(keyboard.direction()).toEqual({ dx: 0, dy: 0 });
});
