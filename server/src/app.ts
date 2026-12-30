import { type Server, defineRoom, defineServer, matchMaker } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express, { type Application, type NextFunction, type Request, type Response } from "express";
import type { Accounts } from "./auth/accounts.ts";
import { authRoutes } from "./auth/routes.ts";
import type { CharacterSaver } from "./characters/saver.ts";
import type { Config } from "./config.ts";
import type { Db } from "./db/db.ts";
import { TownRoom } from "./rooms/TownRoom.ts";

export interface ExpressDeps {
  accounts: Accounts;
  production: boolean;
  isReady: () => boolean;
}

export function configureExpress(app: Application, deps: ExpressDeps): void {
  app.disable("x-powered-by");
  if (deps.production) app.set("trust proxy", 1);

  app.get("/healthz", (_req, res) => {
    // ไม่แตะฐานข้อมูล เพื่อให้ฐานข้อมูลฟรีได้หลับ
    if (deps.isReady()) res.json({ ok: true });
    else res.status(503).json({ ok: false });
  });

  app.use("/api", express.json({ limit: "10kb" }), authRoutes(deps));
  app.use("/api", (_req, res) => { res.status(404).json({ error: "ไม่พบหน้านี้" }); });
  app.use("/api", (error: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    res.status(error.status ?? 500).json({ error: "ข้อมูลไม่ถูกต้อง" });
  });
}

export interface Services {
  db: Db;
  accounts: Accounts;
  saver: CharacterSaver;
  config: Config;
}

export function createGameServer(services: Services, options: { gracefullyShutdown?: boolean } = {}): Server {
  TownRoom.services = services;
  // ไม่ให้ไคลเอนต์สร้างห้องเอง เมืองต้องมีสำเนาเดียว
  matchMaker.controller.exposedMethods = ["join", "reconnect"];
  const server = defineServer({
    greet: false,
    gracefullyShutdown: options.gracefullyShutdown ?? true,
    transport: new WebSocketTransport({ maxPayload: 4096 }),
    rooms: { town: defineRoom(TownRoom) },
    express: (app) => configureExpress(app, {
      accounts: services.accounts,
      production: services.config.production,
      isReady: () => TownRoom.current !== undefined,
    }),
  });
  server.onBeforeShutdown(async () => {
    services.saver.stop();
    await services.saver.flushAll();
  });
  return server;
}

/** เรียกหลัง server.listen */
export async function startTown(): Promise<void> {
  await matchMaker.createRoom("town", {});
}
