import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import type { Config } from "../config.ts";

export interface Queryable {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function openDb(config: Config): Promise<Db> {
  if (config.production) return Promise.resolve(pgDb(createPool(config.databaseUrl!)));
  return openPglite(process.env.PGLITE_DIR ?? fileURLToPath(new URL("../../../.data/pglite", import.meta.url)));
}

/** สำหรับเทสต์ */
export async function openMemoryDb(snapshot?: Blob): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  return pgliteDb(await PGlite.create({ loadDataDir: snapshot }));
}

export function createPool(url: string, options: pg.PoolConfig = {}): pg.Pool {
  const pool = new pg.Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    // สายที่เงียบไปโดยไม่ตัดจะค้างตลอด ทำให้เซฟรอบถัดไปไม่ได้ทำงาน
    query_timeout: 10_000,
    keepAlive: true,
    ...options,
  });
  // ฐานข้อมูลแบบฟรีหลับแล้วตัดการเชื่อมต่อที่ว่างอยู่ ถ้าไม่รับ event นี้ process จะล่ม
  pool.on("error", (error) => console.error("การเชื่อมต่อฐานข้อมูลหลุด:", error.message));
  return pool;
}

export function pgDb(pool: pg.Pool): Db {
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await pool.query(sql, params)).rows as T[],
    async transaction(fn) {
      const client = await pool.connect();
      let broken: Error | undefined;
      // pool เลิกฟัง error ของสายที่ถูกยืมไป ถ้าไม่ฟังเอง สายหลุดแล้ว process จะล่ม
      const onError = (error: Error) => { broken = error; };
      client.on("error", onError);
      try {
        await client.query("begin");
        const result = await fn({
          query: async <T>(sql: string, params?: unknown[]) => (await client.query(sql, params)).rows as T[],
        });
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch((e: Error) => { broken = e; });
        throw error;
      } finally {
        client.release(broken);
        client.off("error", onError);
      }
    },
    close: () => pool.end(),
  };
}

async function openPglite(dir: string): Promise<Db> {
  await mkdir(dir, { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  return pgliteDb(await PGlite.create(dir));
}

function pgliteDb(lite: PGlite): Db {
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params as never[])).rows,
    transaction: (fn) =>
      lite.transaction((tx) =>
        fn({ query: async <T>(sql: string, params?: unknown[]) => (await tx.query<T>(sql, params as never[])).rows }),
      ),
    close: () => lite.close(),
  };
}
