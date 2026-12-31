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
