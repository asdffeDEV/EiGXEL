import { afterAll, beforeAll, beforeEach } from "vitest";
import { type Db, openMemoryDb } from "../src/db/db.ts";
import { migrate } from "../src/db/migrate.ts";

/** ฐานข้อมูลเดียวต่อไฟล์เทสต์ (สร้างใหม่ช้า) ล้างข้อมูลก่อนทุกเทสต์ */
export function useTestDb(): { db: Db } {
  const holder = {} as { db: Db };
  beforeAll(async () => { holder.db = await openMemoryDb(); await migrate(holder.db); });
  beforeEach(async () => { await holder.db.query("truncate accounts restart identity cascade"); });
  afterAll(() => holder.db.close());
  return holder;
}
