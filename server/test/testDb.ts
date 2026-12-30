import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { COST } from "../src/auth/password.ts";
import { type Db, openMemoryDb } from "../src/db/db.ts";
import { migrate } from "../src/db/migrate.ts";

Object.assign(COST, { n: 2 ** 10, p: 1 });

/** ฐานข้อมูลเดียวต่อไฟล์เทสต์ ล้างข้อมูลก่อนทุกเทสต์ */
export function useTestDb(): { db: Db } {
  const holder = {} as { db: Db };
  beforeAll(async () => { holder.db = await openMemoryDb(new Blob([await readFile(inject("emptyDatabase"))])); await migrate(holder.db); });
  beforeEach(async () => { await holder.db.query("truncate accounts restart identity cascade"); });
  afterAll(() => holder.db.close());
  return holder;
}
