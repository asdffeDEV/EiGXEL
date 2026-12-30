import { expect, it } from "vitest";
import { createPool } from "../src/db/db.ts";
import { migrate } from "../src/db/migrate.ts";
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
