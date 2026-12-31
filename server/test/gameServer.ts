import type { AddressInfo } from "node:net";
import { ColyseusSDK, type Room as ClientRoom } from "@colyseus/sdk";
import type { Server } from "@colyseus/core";
import { GAME_VERSION } from "@mmo/shared";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createGameServer, startTown, type Services } from "../src/app.ts";
import { Accounts } from "../src/auth/accounts.ts";
import { PgCharacterRepo } from "../src/characters/repo.ts";
import { CharacterSaver } from "../src/characters/saver.ts";
import { TownRoom } from "../src/rooms/TownRoom.ts";
import type { TownState } from "../src/rooms/schema.ts";
import { useTestDb } from "./testDb.ts";

export type Joined = ClientRoom<any, TownState>;

/** เซิร์ฟเวอร์จริงบนพอร์ตสุ่ม ผู้ดูแลชื่อ boss */
export function useGameServer() {
  const t = useTestDb();
  const game = { t } as { t: typeof t; server: Server; url: string; services: Services };
  const rooms: Joined[] = [];

  beforeAll(async () => {
    const services: Services = {
      db: t.db,
      accounts: new Accounts(t.db, "boss"),
      saver: new CharacterSaver(new PgCharacterRepo(t.db)),
      config: { port: 0, production: false },
    };
    game.services = services;
    game.server = createGameServer(services, { gracefullyShutdown: false });
    await game.server.listen(0);
    await startTown();
    const { port } = game.server.transport.server!.address() as AddressInfo;
    game.url = `http://127.0.0.1:${port}`;
  });
  beforeEach(async () => {
    await Promise.all(rooms.splice(0).map((r) => r.leave().catch(() => {})));
  });
  afterAll(() => game.server.gracefullyShutdown(false).catch(() => {}));

  const sdk = (token?: string) => new ColyseusSDK(game.url, token ? { headers: { cookie: `sid=${token}` } } : {});
  return Object.assign(game, {
    sdk,
    room: () => TownRoom.current!,
    async signUp(name: string) {
      const { token, user } = await game.services.accounts.register(name, "password1");
      return { token, accountId: user.accountId };
    },
    async join(token: string, options: object = {}): Promise<Joined> {
      const room: Joined = await sdk(token).join("town", { v: GAME_VERSION, ...options });
      room.onMessage("chat", () => {});
      rooms.push(room);
      await new Promise<void>((resolve) => { if (room.state?.players?.size) resolve(); else room.onStateChange.once(() => resolve()); });
      return room;
    },
  });
}
