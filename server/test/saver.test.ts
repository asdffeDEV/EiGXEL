import type { Item } from "@mmo/shared";
import { expect, it, vi } from "vitest";
import { type CharacterData, PgCharacterRepo } from "../src/characters/repo.ts";
import { CharacterSaver } from "../src/characters/saver.ts";
import { Accounts } from "../src/auth/accounts.ts";
import { useTestDb } from "./testDb.ts";
import { parseItems } from "../src/characters/items.ts";
import { parsePoints } from "../src/characters/points.ts";

const at = (x: number): CharacterData => ({ accountId: "1", zone: "town", x, y: 0, level: 1, xp: 0, hp: null, mana: null, gold: 0, potions: 3, items: [], unknownItems: [], job: null, awakens: 0, points: {} });

/** ต้องโหลดก่อนจึงมีสิทธิ์เซฟ */
async function loaded(repo: ReturnType<typeof fakeRepo>) {
  const saver = new CharacterSaver(repo);
  await saver.load("1");
  return saver;
}

function fakeRepo() {
  const saved: number[] = [];
  return {
    saved,
    peekZone: vi.fn(async () => "town"),
    claim: vi.fn(async () => ({ data: at(saved.at(-1) ?? 0), token: "1" })),
    save: vi.fn(async (c: CharacterData, _token: string) => { saved.push(c.x); return true; }),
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
  const saver = await loaded(repo);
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
  const saver = await loaded(repo);
  let finish!: () => void;
  repo.save.mockImplementationOnce(async (c) => { await new Promise<void>((r) => { finish = r; }); repo.saved.push(c.x); return true; });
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
  const saver = await loaded(repo);
  const data = at(3);
  saver.update(data);
  data.x = 99;
  await saver.flushAll();
  expect(repo.saved).toEqual([3]);
});

it("ออกแล้วเข้าใหม่ระหว่างที่เซฟยังไม่สำเร็จ ได้ข้อมูลล่าสุด ไม่ยึดสิทธิ์ใหม่ และเซฟต่อได้", async () => {
  const repo = fakeRepo();
  const saver = await loaded(repo);
  vi.spyOn(console, "error").mockImplementation(() => {});
  repo.save.mockRejectedValueOnce(new Error("ฐานข้อมูลหลับ"));
  saver.update({ ...at(7), level: 4 });
  await saver.flush("1");
  expect(await saver.load("1")).toMatchObject({ x: 7, level: 4 });
  expect(repo.claim).toHaveBeenCalledTimes(1);
  expect(await saver.flush("1")).toBe(true);
  expect(repo.saved).toEqual([7]);
});

it("รู้พื้นที่จากข้อมูลที่ยังไม่ถึงฐานข้อมูลก่อน", async () => {
  const repo = fakeRepo();
  const saver = await loaded(repo);
  expect(await saver.zoneOf("1")).toBe("town");
  saver.update({ ...at(1), zone: "field" });
  expect(await saver.zoneOf("1")).toBe("field");
});

const t = useTestDb();
const sword: Item = { id: "a", slot: "weapon", level: 5, rarity: "rare", stats: { atk: 10, critChance: 0.05, lifesteal: 0.03 }, on: true };
const signUp = async () => (await new Accounts(t.db).register("nari", "password1")).user.accountId;
const repoSaver = () => {
  const saver = new CharacterSaver(new PgCharacterRepo(t.db));
  const lost = vi.fn();
  saver.onLost(lost);
  return { saver, lost };
};

it("เซฟลงฐานข้อมูลแล้วโหลดกลับได้เท่าเดิม", async () => {
  const accountId = await signUp();
  const repo = new PgCharacterRepo(t.db);
  const { data, token } = await repo.claim(accountId);
  expect(data).toMatchObject({ accountId, zone: "town", level: 1, xp: 0, hp: null, mana: null, gold: 0, potions: 3, items: [], unknownItems: [], job: null, awakens: 0, points: {} });
  const next: CharacterData = {
    accountId, zone: "field", x: 123.5, y: 44.25, level: 3, xp: 120, hp: 50.5, mana: 12, gold: 340, potions: 7, items: [sword, { ...sword, id: "b", slot: "armor", on: false }, { ...sword, id: "c", job: "mage", on: false }], unknownItems: [], job: "archer", awakens: 12, points: { atk: 3, skill1: 5, upclass: 1 },
  };
  expect(await repo.save(next, token)).toBe(true);
  expect((await repo.claim(accountId)).data).toEqual(next);
  expect(await repo.peekZone(accountId)).toBe("field");
  await expect(repo.claim("999")).rejects.toThrow();
  await expect(repo.peekZone("999")).rejects.toThrow();
});

it("เซิร์ฟเวอร์เก่าเซฟหลังเซิร์ฟเวอร์ใหม่โหลดแล้ว: ถูกปฏิเสธและเลเวลใหม่ยังอยู่", async () => {
  const accountId = await signUp();
  const [old, fresh] = [repoSaver(), repoSaver()];
  const character = await old.saver.load(accountId);
  await fresh.saver.load(accountId);
  fresh.saver.update({ ...character, level: 5 });
  expect(await fresh.saver.flush(accountId)).toBe(true);
  old.saver.update({ ...character, level: 4 });
  expect(await old.saver.flush(accountId)).toBe(true);
  expect(old.lost.mock.calls).toEqual([[accountId]]);
  // หมดสิทธิ์แล้ว ข้อมูลที่ยังส่งมาต้องไม่ถูกเก็บหรือลองใหม่
  old.saver.update({ ...character, level: 4 });
  expect(await old.saver.flushAll()).toBe(true);
  expect(old.lost).toHaveBeenCalledTimes(1);
  expect(fresh.lost).not.toHaveBeenCalled();
  expect((await fresh.saver.load(accountId)).level).toBe(5);
});

it("ของที่รุ่นนี้ไม่รู้จักไม่ทำให้เข้าเกมไม่ได้ และยังอยู่หลังเซฟ", async () => {
  const accountId = await signUp();
  const strange = [{ ...sword, id: "c", slot: "pet" }, { ...sword, id: "d", gem: "ruby" }, { ...sword, id: "e", stats: { luck: 1 } }, 5];
  await t.db.query("update characters set items = $1::text::jsonb", [JSON.stringify([sword, ...strange])]);
  const repo = new PgCharacterRepo(t.db);
  const { data, token } = await repo.claim(accountId);
  expect(data).toMatchObject({ items: [sword], unknownItems: strange });
  await repo.save({ ...data, items: [] }, token);
  expect(await t.db.query("select items from characters")).toEqual([{ items: strange }]);
});

it("อาชีพที่รุ่นนี้ไม่รู้จักเซฟกลับเหมือนเดิม", async () => {
  const accountId = await signUp();
  await t.db.query("update characters set job = 'ninja'");
  const repo = new PgCharacterRepo(t.db);
  const { data, token } = await repo.claim(accountId);
  expect(data.job).toBe("ninja");
  await repo.save({ ...data, level: 2 }, token);
  expect(await t.db.query("select level, job from characters")).toEqual([{ level: 2, job: "ninja" }]);
});

it("อาวุธของอาชีพที่รุ่นนี้ยังไม่มีถูกเก็บไว้ทั้งก้อน และใส่ซ้อนช่องเดียวกันเหลือชิ้นเดียว", () => {
  const future = { ...sword, id: "z", job: "priest" };
  expect(parseItems([sword, future, { ...sword, id: "twin" }])).toEqual({ items: [sword, { ...sword, id: "twin", on: false }], unknownItems: [future] });
});

it("แต้มในเซฟที่ไม่ใช่จำนวนเต็มบวกถูกทิ้ง แต้มจึงกลับมาใส่ใหม่ได้", () => {
  expect(parsePoints({ atk: 2, hp: -1, dodge: 1.5, haste: "9", later: 4, lifesteal: 0 })).toEqual({ atk: 2, later: 4 });
  for (const bad of [null, [], 5, "x"]) expect(parsePoints(bad)).toEqual({});
});
