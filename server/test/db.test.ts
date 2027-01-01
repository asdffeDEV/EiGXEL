import { expect, it } from "vitest";
import { createPool, openMemoryDb } from "../src/db/db.ts";
import { migrate } from "../src/db/migrate.ts";
import { MIGRATIONS } from "../src/db/migrations.ts";
import { useTestDb } from "./testDb.ts";

const t = useTestDb();

const insert = "insert into accounts (username, username_key, password_hash) values ($1, $1, 'h')";

it("migrate ซ้ำแล้วข้อมูลเดิมอยู่ครบ", async () => {
  await t.db.query(insert, ["nari"]);
  await migrate(t.db);
  expect(await t.db.query("select username from accounts")).toEqual([{ username: "nari" }]);
});

it("transaction ที่ล้มเหลวไม่เหลือข้อมูล", async () => {
  await expect(t.db.transaction(async (tx) => {
    await tx.query(insert, ["nari"]);
    throw new Error("พังกลางทาง");
  })).rejects.toThrow("พังกลางทาง");
  expect(await t.db.query("select * from accounts")).toEqual([]);
});

it("ฐานข้อมูลตัดการเชื่อมต่อที่ว่างอยู่แล้วเซิร์ฟเวอร์ไม่ล่ม", async () => {
  const pool = createPool("postgres://localhost:1/none");
  expect(() => pool.emit("error", new Error("terminated"), undefined as never)).not.toThrow();
  await pool.end();
});

it("ฐานข้อมูลจากช่วงที่ 1 อัปเกรดแล้วตัวละครเดิมเป็นเลเวล 1 ที่เดิม และโค้ดรุ่นก่อนยังเซฟได้", async () => {
  const db = await openMemoryDb();
  try {
    await db.query("create table schema_migrations (id integer primary key)");
    for (const sql of MIGRATIONS[0]!.sql) await db.query(sql);
    await db.query("insert into schema_migrations values (1)");
    await db.query(insert, ["nari"]);
    await db.query("insert into characters (account_id, x, y) values (1, 40, 50)");
    await migrate(db);
    const row = () => db.query("select zone, x, y, level, xp, hp, mana from characters");
    expect(await row()).toEqual([{ zone: "town", x: 40, y: 50, level: 1, xp: 0, hp: null, mana: null }]);
    await db.query("update characters set level = 6");
    // คำสั่งเซฟของรุ่นที่ออนไลน์อยู่ก่อนช่วงที่ 2 ใช้ตอน deploy ซ้อนกันหรือ Rollback
    await db.query("update characters set zone = $2, x = $3, y = $4, updated_at = now() where account_id = $1", ["1", "town", 1, 2]);
    expect(await row()).toMatchObject([{ x: 1, y: 2, level: 6 }]);
  } finally {
    await db.close();
  }
});

it("ฐานข้อมูลจากช่วงที่ 2 อัปเกรดแล้วเลเวลเดิมอยู่ ทอง 0 ยา 3 กระเป๋าว่าง และโค้ดรุ่นก่อนเซฟได้โดยไม่แตะของ", async () => {
  const db = await openMemoryDb();
  try {
    await db.query("create table schema_migrations (id integer primary key)");
    for (const { id, sql } of MIGRATIONS.slice(0, 2)) {
      for (const statement of sql) await db.query(statement);
      await db.query("insert into schema_migrations values ($1)", [id]);
    }
    await db.query(insert, ["nari"]);
    await db.query("insert into characters (account_id, x, y, level, xp) values (1, 40, 50, 7, 90)");
    await migrate(db);
    const row = () => db.query("select level, xp, gold, potions, items from characters");
    expect(await row()).toEqual([{ level: 7, xp: 90, gold: 0, potions: 3, items: [] }]);
    await db.query(`update characters set gold = 55, items = '[{"id":"a"}]'`);
    await db.query(
      `update characters set zone = $3, x = $4, y = $5, level = $6, xp = $7, hp = $8, mana = $9, updated_at = now()
       where account_id = $1 and save_token = $2::bigint returning id`, ["1", "0", "town", 1, 2, 8, 0, null, null]);
    expect(await row()).toEqual([{ level: 8, xp: 0, gold: 55, potions: 3, items: [{ id: "a" }] }]);
  } finally {
    await db.close();
  }
});

it("ฐานข้อมูลจากช่วงที่ 3A อัปเกรดแล้วยังไม่มีอาชีพ และโค้ดรุ่นก่อนเซฟได้โดยไม่แตะอาชีพ", async () => {
  const db = await openMemoryDb();
  try {
    await db.query("create table schema_migrations (id integer primary key)");
    for (const { id, sql } of MIGRATIONS.slice(0, 3)) {
      for (const statement of sql) await db.query(statement);
      await db.query("insert into schema_migrations values ($1)", [id]);
    }
    await db.query(insert, ["nari"]);
    await db.query("insert into characters (account_id, x, y, level, xp, gold) values (1, 40, 50, 7, 90, 55)");
    await migrate(db);
    const row = () => db.query("select level, xp, gold, potions, job from characters");
    expect(await row()).toEqual([{ level: 7, xp: 90, gold: 55, potions: 3, job: null }]);
    await db.query("update characters set job = 'mage'");
    await db.query(
      `update characters set zone = $3, x = $4, y = $5, level = $6, xp = $7, hp = $8, mana = $9,
         gold = $10, potions = $11, items = $12::text::jsonb, updated_at = now()
       where account_id = $1 and save_token = $2::bigint returning id`, ["1", "0", "town", 1, 2, 8, 0, null, null, 60, 2, "[]"]);
    expect(await row()).toEqual([{ level: 8, xp: 0, gold: 60, potions: 2, job: "mage" }]);
  } finally {
    await db.close();
  }
});

it("ฐานข้อมูลก่อนมีตื่นพลังอัปเกรดแล้วเป็น 0 ครั้ง ไม่มีแต้ม และโค้ดรุ่นก่อนเซฟได้โดยไม่แตะ", async () => {
  const db = await openMemoryDb();
  try {
    await db.query("create table schema_migrations (id integer primary key)");
    for (const { id, sql } of MIGRATIONS.slice(0, 4)) {
      for (const statement of sql) await db.query(statement);
      await db.query("insert into schema_migrations values ($1)", [id]);
    }
    await db.query(insert, ["nari"]);
    await db.query("insert into characters (account_id, x, y, level, job) values (1, 40, 50, 10, 'mage')");
    await migrate(db);
    const row = () => db.query("select level, job, awakens, points from characters");
    expect(await row()).toEqual([{ level: 10, job: "mage", awakens: 0, points: {} }]);
    await db.query(`update characters set awakens = 2, points = '{"atk":1}'`);
    await db.query("update characters set level = $2, xp = 0, gold = 1, potions = 1, items = '[]', job = 'mage', updated_at = now() where account_id = $1", ["1", 3]);
    expect(await row()).toEqual([{ level: 3, job: "mage", awakens: 2, points: { atk: 1 } }]);
  } finally {
    await db.close();
  }
});
