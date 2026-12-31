import { createGameServer, startTown } from "./app.ts";
import { Accounts } from "./auth/accounts.ts";
import { PgCharacterRepo } from "./characters/repo.ts";
import { CharacterSaver } from "./characters/saver.ts";
import { loadConfig } from "./config.ts";
import { openDb } from "./db/db.ts";
import { migrate } from "./db/migrate.ts";

const config = loadConfig(process.env);
const db = await openDb(config);
await migrate(db);
if (config.startGold !== undefined) await db.query(`alter table characters alter column gold set default ${config.startGold}`);

const saver = new CharacterSaver(new PgCharacterRepo(db));
const server = createGameServer({ db, saver, config, accounts: new Accounts(db, config.adminUsername) });
server.onShutdown(async () => {
  for (let attempt = 0; attempt < 3 && !(await saver.flushAll()); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  await db.close();
});

await server.listen(config.port);
await startTown();
saver.start();
console.log(`เซิร์ฟเวอร์พร้อมที่พอร์ต ${config.port}`);
