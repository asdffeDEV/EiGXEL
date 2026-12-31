import { SESSION_DAYS, type ZoneId } from "@mmo/shared";
import { type Request, type Response, Router } from "express";
import { z } from "zod";
import { AuthError, type AuthErrorCode, type Accounts, type SessionUser } from "./accounts.ts";
import { RateLimiter } from "./rateLimit.ts";

const MINUTE = 60_000;
const STATUS: Record<AuthErrorCode, number> = {
  invalid_input: 400, name_taken: 409, bad_credentials: 401, banned: 403, not_found: 404,
};
const TOO_MANY = "ลองบ่อยเกินไป พักสักครู่แล้วลองใหม่";

const Credentials = z.object({ username: z.string().max(100), password: z.string().max(200) });
const PasswordChange = z.object({ current: z.string().max(200), next: z.string().max(200) });

export function readSessionCookie(header: string | null | undefined): string | undefined {
  for (const part of header?.split(";") ?? []) {
    const [name, value] = part.trim().split("=", 2);
    if (name === "sid") return value;
  }
  return undefined;
}

export function sendError(res: Response, error: unknown): void {
  if (error instanceof AuthError) {
    res.status(STATUS[error.code]).json({ error: error.message });
  } else if (error instanceof z.ZodError) {
    res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง" });
  } else {
    console.error("API ผิดพลาด:", error instanceof Error ? error.message : error);
    res.status(500).json({ error: "เซิร์ฟเวอร์มีปัญหา ลองใหม่อีกครั้ง" });
  }
}

export function authRoutes({ accounts, production, enter }: {
  accounts: Accounts; production: boolean; enter: (accountId: string) => Promise<ZoneId>;
}): Router {
  const router = Router();
  const attempts = new RateLimiter(20, 15 * MINUTE);
  /** ไม่คืนโควตาแม้สำเร็จ เพราะการแฮชรหัสผ่านใช้ CPU มากจนเกมกระตุกได้ */
  const total = new RateLimiter(60, 15 * MINUTE);
  const registrations = new RateLimiter(production ? 5 : 100, 60 * MINUTE);
  const cookieOptions = { httpOnly: true, sameSite: "lax", secure: production, path: "/" } as const;

  // Render อยู่หลัง Cloudflare ซึ่งเขียนทับ header นี้เสมอ
  const ipOf = (req: Request) => (production && req.get("cf-connecting-ip")) || req.ip || "unknown";
  const signIn = (res: Response, status: number, result: { token: string; user: SessionUser }) => {
    res.cookie("sid", result.token, { ...cookieOptions, maxAge: SESSION_DAYS * 24 * 60 * MINUTE });
    res.status(status).json({ username: result.user.username, isAdmin: result.user.isAdmin });
  };

  /** นับโควตาก่อนทำงาน (กันยิงพร้อมกัน) แล้วคืนให้เมื่อสำเร็จ */
  const limited = (handler: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
    const ip = ipOf(req);
    if (!total.hit(ip) || !attempts.hit(ip)) return void res.status(429).json({ error: TOO_MANY });
    try {
      await handler(req, res);
      attempts.refund(ip);
    } catch (error) {
      sendError(res, error);
    }
  };

  router.post("/register", limited(async (req, res) => {
    const { username, password } = Credentials.parse(req.body);
    const ip = ipOf(req);
    if (!registrations.hit(ip)) return void res.status(429).json({ error: TOO_MANY });
    try {
      signIn(res, 201, await accounts.register(username, password));
    } catch (error) {
      registrations.refund(ip);
      throw error;
    }
  }));

  router.post("/login", limited(async (req, res) => {
    const { username, password } = Credentials.parse(req.body);
    signIn(res, 200, await accounts.login(username, password));
  }));

  router.post("/password", limited(async (req, res) => {
    const token = readSessionCookie(req.headers.cookie);
    const user = await accounts.bySession(token);
    if (!token || !user) return void res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
    const { current, next } = PasswordChange.parse(req.body);
    await accounts.changePassword(user.accountId, current, next, token);
    res.status(204).end();
  }));

  router.post("/logout", async (req, res) => {
    try {
      const token = readSessionCookie(req.headers.cookie);
      if (token) await accounts.logout(token);
      res.clearCookie("sid", cookieOptions).status(204).end();
    } catch (error) {
      sendError(res, error);
    }
  });

  router.get("/me", async (req, res) => {
    try {
      const user = await accounts.bySession(readSessionCookie(req.headers.cookie));
      if (!user) return void res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
      res.json({ username: user.username, isAdmin: user.isAdmin });
    } catch (error) {
      sendError(res, error);
    }
  });

  router.post("/enter", async (req, res) => {
    try {
      const user = await accounts.bySession(readSessionCookie(req.headers.cookie));
      if (!user) return void res.status(401).json({ error: "กรุณาเข้าสู่ระบบ" });
      res.json({ zone: await enter(user.accountId) });
    } catch (error) {
      sendError(res, error);
    }
  });

  return router;
}
