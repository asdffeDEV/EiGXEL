import { expect, it, vi } from "vitest";
import { type CharacterData, PgCharacterRepo } from "../src/characters/repo.ts";
import { CharacterSaver } from "../src/characters/saver.ts";
import { Accounts } from "../src/auth/accounts.ts";
import { useTestDb } from "./testDb.ts";

const at = (x: number): CharacterData => ({ accountId: "1", zone: "town", x, y: 0 });

function fakeRepo() {
  const saved: number[] = [];
  return {
    saved,
    load: vi.fn(async () => at(saved.at(-1) ?? 0)),
    save: vi.fn(async (c: CharacterData) => { saved.push(c.x); }),
  };
}

it("ไม่มีการเปลี่ยนแปลงก็ไม่เซฟ และไม่เซฟซ้ำของเดิม", async () => {
  const repo = fakeRepo();
  const saver = new CharacterSaver(repo);
  await saver.load("1");
  expect(await saver.flushAll()).toBe(true);
  expect(repo.save).not.toHaveBeenCalled();
  saver.update(at(5));
  await saver.flushAll();
  await saver.flushAll();
  expect(repo.saved).toEqual([5]);
});

it("เซฟล้มเหลวแล้วค่าล่าสุดยังอยู่ และรอบถัดไปสำเร็จ", async () => {
  const repo = fakeRepo();
  const saver = new CharacterSaver(repo);
  vi.spyOn(console, "error").mockImplementation(() => {});
  repo.save.mockRejectedValueOnce(new Error("ฐานข้อมูลหลับ"));
  saver.update(at(7));
  expect(await saver.flush("1")).toBe(false);
  expect(await saver.load("1")).toEqual(at(7));
  expect(await saver.flushAll()).toBe(true);
  expect(repo.saved).toEqual([7]);
});

it("เปลี่ยนระหว่างกำลังเซฟ ค่าใหม่ไม่หายและถูกเซฟทีหลัง", async () => {
  const repo = fakeRepo();
  const saver = new CharacterSaver(repo);
  let finish!: () => void;
  repo.save.mockImplementationOnce(async (c) => { await new Promise<void>((r) => { finish = r; }); repo.saved.push(c.x); });
  saver.update(at(1));
  const first = saver.flush("1");
  await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
  saver.update(at(2));
  const second = saver.flush("1");
  finish();
  expect(await Promise.all([first, second])).toEqual([true, true]);
  expect(repo.saved).toEqual([1, 2]);
});

it("update คัดลอกค่า การแก้ของเดิมทีหลังไม่มีผล", async () => {
  const repo = fakeRepo();
  const saver = new CharacterSaver(repo);
  const data = at(3);
  saver.update(data);
  data.x = 99;
  await saver.flushAll();
  expect(repo.saved).toEqual([3]);
});

const t = useTestDb();
it("เซฟลงฐานข้อมูลแล้วโหลดกลับได้เท่าเดิม", async () => {
  const { user } = await new Accounts(t.db).register("nari", "password1");
  const repo = new PgCharacterRepo(t.db);
  await repo.save({ accountId: user.accountId, zone: "town", x: 123.5, y: 44.25 });
  expect(await repo.load(user.accountId)).toEqual({ accountId: user.accountId, zone: "town", x: 123.5, y: 44.25 });
  await expect(repo.load("999")).rejects.toThrow();
});
