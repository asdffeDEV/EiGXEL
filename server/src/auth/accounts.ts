import { createHash, randomBytes } from "node:crypto";
import { SESSION_DAYS, TOWN } from "@mmo/shared";
import type { Db, Queryable } from "../db/db.ts";
import { hashPassword, verifyPassword } from "./password.ts";

export type SessionUser = { accountId: string; username: string; isAdmin: boolean; mutedUntil: Date | null };
export type AuthErrorCode = "invalid_input" | "name_taken" | "bad_credentials" | "banned" | "not_found";

const MESSAGES: Record<AuthErrorCode, string> = {
  invalid_input: "ข้อมูลไม่ถูกต้อง",
  name_taken: "ชื่อนี้มีคนใช้แล้ว",
  bad_credentials: "ชื่อหรือรหัสผ่านไม่ถูกต้อง",
  banned: "บัญชีนี้ถูกระงับ",
  not_found: "ไม่พบผู้เล่นนี้",
};

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message = MESSAGES[code]) {
    super(message);
  }
}

/** รวมตัวอักษรไทยที่พิมพ์ต่างกันแต่หน้าตาเหมือนกัน ซึ่ง NFC ไม่รวมให้ (นิคหิต+า = ำ, เ+เ = แ) */
function cleanName(name: string): string {
  return name.trim().normalize("NFC").replace(/\u0e4d([\u0e48-\u0e4b]?)\u0e32/g, "$1\u0e33").replace(/\u0e40\u0e40/g, "\u0e41");
}

export function usernameKey(name: string): string {
  return cleanName(name).toLowerCase();
}

function validName(raw: string): string {
  const name = cleanName(raw);
  if (!/^[\p{Script=Thai}A-Za-z0-9]{3,16}$/u.test(name)) {
    throw new AuthError("invalid_input", "ชื่อต้องยาว 3-16 ตัว ใช้ได้เฉพาะไทย อังกฤษ และตัวเลข");
  }
  return name;
}

function checkPassword(password: string): void {
  if (password.length < 8 || password.length > 128) {
    throw new AuthError("invalid_input", "รหัสผ่านต้องยาว 8-128 ตัว");
  }
}

const MAX_SESSIONS = 10;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

type AccountRow = { id: string; username: string; username_key: string; password_hash: string; banned: boolean; muted_until: Date | null };
const COLUMNS = "a.id::text as id, a.username, a.username_key, a.password_hash, a.banned, a.muted_until";

export class Accounts {
  private readonly adminKey: string | undefined;
  private dummyHash: Promise<string> | undefined;

  constructor(private readonly db: Db, adminUsername?: string) {
    this.adminKey = adminUsername && usernameKey(adminUsername);
  }

  async register(username: string, password: string): Promise<{ token: string; user: SessionUser }> {
    const name = validName(username);
    checkPassword(password);
    const hash = await hashPassword(password);
    try {
      return await this.db.transaction(async (tx) => {
        const [row] = await tx.query<AccountRow>(
          `insert into accounts as a (username, username_key, password_hash) values ($1, $2, $3) returning ${COLUMNS}`,
          [name, usernameKey(name), hash],
        );
        await tx.query("insert into characters (account_id, zone, x, y) values ($1, $2, $3, $4)",
          [row!.id, TOWN.id, TOWN.spawn.x, TOWN.spawn.y]);
        return { token: await this.createSession(tx, row!.id), user: this.toUser(row!) };
      });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") throw new AuthError("name_taken");
      throw error;
    }
  }

  async login(username: string, password: string): Promise<{ token: string; user: SessionUser }> {
    const [row] = await this.db.query<AccountRow>(
      `select ${COLUMNS} from accounts a where a.username_key = $1`, [usernameKey(username)]);
    // ชื่อที่ไม่มีก็คำนวณแฮช เพื่อไม่ให้เดาได้จากเวลาตอบว่าชื่อไหนมีอยู่
    const hash = row?.password_hash ?? (await (this.dummyHash ??= hashPassword("dummy")));
    const correct = await verifyPassword(password.slice(0, 129), hash);
    if (!row || !correct) throw new AuthError("bad_credentials");
    if (row.banned) throw new AuthError("banned");
    await this.db.query("delete from sessions where account_id = $1 and expires_at <= now()", [row.id]);
    return { token: await this.createSession(this.db, row.id), user: this.toUser(row) };
  }

  async bySession(token: string | undefined): Promise<SessionUser | null> {
    if (!token) return null;
    const [row] = await this.db.query<AccountRow>(
      `select ${COLUMNS} from sessions s join accounts a on a.id = s.account_id
       where s.token_hash = $1 and s.expires_at > now() and not a.banned`, [hashToken(token)]);
    return row ? this.toUser(row) : null;
  }

  async logout(token: string): Promise<void> {
    await this.db.query("delete from sessions where token_hash = $1", [hashToken(token)]);
  }

  async changePassword(accountId: string, current: string, next: string, keepToken: string): Promise<void> {
    checkPassword(next);
    const [row] = await this.db.query<AccountRow>(`select ${COLUMNS} from accounts a where a.id = $1`, [accountId]);
    if (!row || !(await verifyPassword(current, row.password_hash))) {
      throw new AuthError("bad_credentials", "รหัสผ่านปัจจุบันไม่ถูกต้อง");
    }
    const hash = await hashPassword(next);
    await this.db.transaction(async (tx) => {
      await tx.query("update accounts set password_hash = $2 where id = $1", [accountId, hash]);
      await tx.query("delete from sessions where account_id = $1 and token_hash <> $2", [accountId, hashToken(keepToken)]);
    });
  }

  async resetPassword(username: string): Promise<{ accountId: string; password: string }> {
    const password = randomBytes(9).toString("base64url");
    const hash = await hashPassword(password);
    return this.db.transaction(async (tx) => {
      const accountId = await this.updateByName(tx, username, "password_hash", hash);
      await tx.query("delete from sessions where account_id = $1", [accountId]);
      return { accountId, password };
    });
  }

  async setBanned(username: string, banned: boolean): Promise<{ accountId: string }> {
    return this.db.transaction(async (tx) => {
      const accountId = await this.updateByName(tx, username, "banned", banned);
      if (banned) await tx.query("delete from sessions where account_id = $1", [accountId]);
      return { accountId };
    });
  }

  async setMuted(username: string, until: Date | null): Promise<{ accountId: string }> {
    return { accountId: await this.updateByName(this.db, username, "muted_until", until) };
  }

  private async updateByName(
    db: Queryable, username: string, column: "password_hash" | "banned" | "muted_until", value: unknown,
  ): Promise<string> {
    const [row] = await db.query<{ id: string }>(
      `update accounts set ${column} = $2 where username_key = $1 returning id::text as id`, [usernameKey(username), value]);
    if (!row) throw new AuthError("not_found");
    return row.id;
  }

  private async createSession(db: Queryable, accountId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await db.query("insert into sessions (token_hash, account_id, expires_at) values ($1, $2, now() + $3 * interval '1 day')",
      [hashToken(token), accountId, SESSION_DAYS]);
    await db.query(`delete from sessions where token_hash in (
      select token_hash from sessions where account_id = $1 order by expires_at desc offset $2)`, [accountId, MAX_SESSIONS]);
    return token;
  }

  private toUser(row: AccountRow): SessionUser {
    return { accountId: row.id, username: row.username, isAdmin: row.username_key === this.adminKey, mutedUntil: row.muted_until };
  }
}
