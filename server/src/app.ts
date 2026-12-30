import express, { type Application, type NextFunction, type Request, type Response } from "express";
import type { Accounts } from "./auth/accounts.ts";
import { authRoutes } from "./auth/routes.ts";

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
