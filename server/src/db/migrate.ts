import type { Db } from "./db.ts";
import { MIGRATIONS } from "./migrations.ts";

const LOCK_ID = 726_001;

export async function migrate(db: Db): Promise<void> {
  for (const migration of MIGRATIONS) {
    await db.transaction(async (tx) => {
      // กันเซิร์ฟเวอร์เก่ากับใหม่ migrate พร้อมกันตอน deploy
      await tx.query("select pg_advisory_xact_lock($1)", [LOCK_ID]);
      await tx.query("create table if not exists schema_migrations (id integer primary key)");
      const done = await tx.query("select id from schema_migrations where id = $1", [migration.id]);
      if (done.length > 0) return;
      for (const statement of migration.sql) await tx.query(statement);
      await tx.query("insert into schema_migrations (id) values ($1)", [migration.id]);
    });
  }
}
