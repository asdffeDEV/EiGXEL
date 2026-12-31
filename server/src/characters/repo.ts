import type { Db } from "../db/db.ts";

/** hp และ mana เป็น null หมายถึงเต็ม xp นับภายในเลเวลปัจจุบัน */
export type CharacterData = {
  accountId: string; zone: string; x: number; y: number; level: number; xp: number; hp: number | null; mana: number | null;
};

export interface CharacterRepo {
  /** อ่านพื้นที่โดยไม่ยึดสิทธิ์เซฟ */
  peekZone(accountId: string): Promise<string>;
  /** โหลดพร้อมยึดสิทธิ์เซฟ เซิร์ฟเวอร์ที่ถือ token เก่าจะเซฟทับไม่ได้อีก */
  claim(accountId: string): Promise<{ data: CharacterData; token: string }>;
  /** false = มีเซิร์ฟเวอร์อื่นยึดสิทธิ์ไปแล้ว */
  save(character: CharacterData, token: string): Promise<boolean>;
}

const NOT_FOUND = "ไม่พบตัวละครของบัญชีนี้";

export class PgCharacterRepo implements CharacterRepo {
  constructor(private readonly db: Db) {}

  async peekZone(accountId: string): Promise<string> {
    const [row] = await this.db.query<{ zone: string }>("select zone from characters where account_id = $1", [accountId]);
    if (!row) throw new Error(NOT_FOUND);
    return row.zone;
  }

  async claim(accountId: string): Promise<{ data: CharacterData; token: string }> {
    const [row] = await this.db.query<Omit<CharacterData, "accountId"> & { token: string }>(
      `update characters set save_token = save_token + 1 where account_id = $1
       returning zone, x, y, level, xp, hp, mana, save_token::text as token`, [accountId]);
    if (!row) throw new Error(NOT_FOUND);
    const { token, ...data } = row;
    return { data: { accountId, ...data }, token };
  }

  async save(c: CharacterData, token: string): Promise<boolean> {
    const rows = await this.db.query(
      `update characters set zone = $3, x = $4, y = $5, level = $6, xp = $7, hp = $8, mana = $9, updated_at = now()
       where account_id = $1 and save_token = $2::bigint returning id`,
      [c.accountId, token, c.zone, c.x, c.y, c.level, c.xp, c.hp, c.mana]);
    return rows.length > 0;
  }
}
