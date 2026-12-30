import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext { emptyDatabase: string }
}

/** สร้างฐานข้อมูลเปล่าครั้งเดียว (initdb ช้าราว 3 วินาที) ให้ทุกไฟล์เทสต์โหลดไปใช้ */
export default async function setup(project: TestProject) {
  const dir = await mkdtemp(join(tmpdir(), "mmo-test-"));
  const file = join(dir, "empty.tar");
  const lite = await PGlite.create();
  await writeFile(file, Buffer.from(await (await lite.dumpDataDir("none")).arrayBuffer()));
  await lite.close();
  project.provide("emptyDatabase", file);
  return () => rm(dir, { recursive: true, force: true });
}
