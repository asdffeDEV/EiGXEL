import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { type GameRoom, Connection, type Status, closeAction } from "../src/net/connection.ts";

function signal<A extends unknown[]>() {
  const listeners: ((...args: A) => void)[] = [];
  return Object.assign((cb: (...args: A) => void) => { listeners.push(cb); }, {
    emit: (...args: A) => listeners.forEach((l) => l(...args)),
  });
}
const fakeRoom = () => {
  const closing = signal<[{ code: number }]>();
  return {
    onDrop: signal<[]>(), onReconnect: signal<[]>(), onLeave: signal<[number]>(), onError: signal<[number | undefined, string]>(),
    onMessage: (_type: "closing", cb: (event: { code: number }) => void) => closing(cb), closing,
    reconnection: { enabled: true }, leave: vi.fn(async (_consented?: boolean) => 4000),
  };
};
type FakeRoom = ReturnType<typeof fakeRoom>;

let rooms: FakeRoom[];
let statuses: Status[];
const wait = vi.fn(async () => {});
const join = vi.fn<(auto: boolean) => Promise<GameRoom>>();
let connection: Connection;

beforeEach(() => {
  vi.useFakeTimers();
  rooms = [];
  statuses = [];
  wait.mockClear();
  join.mockReset().mockImplementation(async () => { const r = fakeRoom(); rooms.push(r); return r as unknown as GameRoom; });
  connection = new Connection(join, wait);
  connection.onStatus((s) => statuses.push(s));
});
afterEach(() => { vi.useRealTimers(); });

it("แปลรหัสปิดเป็นการกระทำ", () => {
  expect([4100, 4101, 4102, 4103, 1006, 1001, 4001].map(closeAction)).toEqual(["replaced", "idle", "banned", "travel", "rejoin", "rejoin", "rejoin"]);
});

it("เข้าเกมแล้ว online และหลุดชั่วคราวแล้วกลับมา", async () => {
  await connection.start();
  rooms[0]!.onDrop.emit();
  rooms[0]!.onReconnect.emit();
  expect(statuses).toEqual(["connecting", "online", "reconnecting", "online"]);
});

it.each([[4100, "replaced"], [4101, "idle"], [4102, "banned"]] as const)("รหัส %i ไม่ต่อใหม่เองจนกว่าผู้ใช้สั่ง", async (code, status) => {
  await connection.start();
  rooms[0]!.onLeave.emit(code);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(join).toHaveBeenCalledTimes(1);
  expect(statuses.at(-1)).toBe(status);
  await connection.start();
  expect(statuses.at(-1)).toBe("online");
});

it("เซิร์ฟเวอร์รีสตาร์ตแล้วรอให้พร้อมก่อนเข้าใหม่", async () => {
  await connection.start();
  let ready!: () => void;
  wait.mockImplementationOnce(() => new Promise<void>((r) => { ready = r; }));
  rooms[0]!.onLeave.emit(4001);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(1);
  ready();
  await vi.advanceTimersByTimeAsync(0);
  expect(join).toHaveBeenCalledTimes(2);
  expect(statuses.at(-1)).toBe("online");
});

it("ต่อใหม่เองบอกเซิร์ฟเวอร์ว่า auto และหยุดเมื่อถูกแทนที่แล้ว", async () => {
  await connection.start();
  expect(join).toHaveBeenLastCalledWith(false);
  join.mockRejectedValue(Object.assign(new Error("replaced"), { code: 4100 }));
  rooms[0]!.onLeave.emit(4003);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(2);
  expect(join).toHaveBeenLastCalledWith(true);
  expect(statuses.at(-1)).toBe("replaced");
});

it("เข้าไม่สำเร็จให้เว้น 1, 2, 4, 8, 10, 10 วินาที", async () => {
  join.mockRejectedValue(new Error("เน็ตหลุด"));
  void connection.start();
  await vi.advanceTimersByTimeAsync(0);
  let calls = 1;
  for (const seconds of [1, 2, 4, 8, 10, 10]) {
    await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
    expect(join).toHaveBeenCalledTimes(calls);
    await vi.advanceTimersByTimeAsync(1);
    expect(join).toHaveBeenCalledTimes(++calls);
  }
});

it("เซสชันหมดอายุแล้วหยุดและให้ล็อกอินใหม่", async () => {
  join.mockRejectedValue(Object.assign(new Error("กรุณาเข้าสู่ระบบ"), { code: 401 }));
  await connection.start();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(1);
  expect(statuses.at(-1)).toBe("signed_out");
});

it("ออกเองแล้วไม่ต่อใหม่ และกดเริ่มซ้ำไม่เข้าห้องซ้อน", async () => {
  await Promise.all([connection.start(), connection.start()]);
  expect(join).toHaveBeenCalledTimes(1);
  await connection.stop();
  rooms[0]!.onLeave.emit(4000);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(1);
});

it("ข้ามพื้นที่แล้วเข้าใหม่ทันทีโดยไม่รอ และบอกว่ากำลังเดินทาง", async () => {
  await connection.start();
  rooms[0]!.onLeave.emit(4103);
  await vi.advanceTimersByTimeAsync(0);
  expect(join).toHaveBeenCalledTimes(2);
  expect(join).toHaveBeenLastCalledWith(true);
  expect(statuses).toEqual(["connecting", "online", "travelling", "online"]);
});

it("ห้องปลายทางเพิ่งปิดพอดี ลองใหม่จนเข้าได้ ไม่ค้างหน้าเดินทาง", async () => {
  await connection.start();
  join.mockRejectedValueOnce(Object.assign(new Error("no rooms found"), { code: 4210 }))
    .mockRejectedValueOnce(Object.assign(new Error("ตัวละครอยู่อีกพื้นที่"), { code: 4104 }));
  rooms[0]!.onLeave.emit(4103);
  await vi.advanceTimersByTimeAsync(5000);
  expect(statuses.at(-1)).toBe("online");
});

it("ได้ข้อความ closing แล้วทำทันทีโดยไม่รอสัญญาณปิด และปิดฝั่งตัวเองโดยไม่ต่อกลับห้องเดิม", async () => {
  await connection.start();
  const [old] = rooms;
  old!.closing.emit({ code: 4103 });
  await vi.advanceTimersByTimeAsync(0);
  expect(statuses).toEqual(["connecting", "online", "travelling", "online"]);
  expect(old!.reconnection.enabled).toBe(false);
  expect(old!.leave).toHaveBeenCalledWith(false);
  // สัญญาณปิดที่ตามมาทีหลังต้องไม่รบกวนห้องใหม่
  old!.onDrop.emit();
  old!.onLeave.emit(1005);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(2);
  expect(statuses.at(-1)).toBe("online");
});

it("ถูกแทนที่ด้วยข้อความ closing ไม่ต่อใหม่เอง", async () => {
  await connection.start();
  rooms[0]!.closing.emit({ code: 4100 });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(join).toHaveBeenCalledTimes(1);
  expect(statuses.at(-1)).toBe("replaced");
});

it("เซิร์ฟเวอร์ปฏิเสธการต่อกลับ ให้เข้าใหม่เลย แต่ error ของสายที่ยังต่อไม่ได้ให้ลองต่อ", async () => {
  await connection.start();
  rooms[0]!.onDrop.emit();
  rooms[0]!.onError.emit(undefined, "");
  await vi.advanceTimersByTimeAsync(0);
  expect(join).toHaveBeenCalledTimes(1);
  rooms[0]!.onError.emit(4003, "ที่นั่งหมดอายุแล้ว");
  await vi.advanceTimersByTimeAsync(0);
  expect(join).toHaveBeenCalledTimes(2);
  expect(statuses.at(-1)).toBe("online");
});

it("ออกจากระบบไม่รอสัญญาณปิดนานเกิน 1 วินาที", async () => {
  await connection.start();
  rooms[0]!.leave.mockImplementation(() => new Promise(() => {}));
  const stopped = vi.fn();
  void connection.stop().then(stopped);
  await vi.advanceTimersByTimeAsync(1000);
  expect(stopped).toHaveBeenCalled();
});
