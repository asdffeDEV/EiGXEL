import type { Db } from "../db/db.ts";

export type CharacterData = { accountId: string; zone: string; x: number; y: number };

export interface CharacterRepo {
  load(accountId: string): Promise<CharacterData>;
  save(character: CharacterData): Promise<void>;
}

export class PgCharacterRepo implements CharacterRepo {
  constructor(private readonly db: Db) {}

  async load(accountId: string): Promise<CharacterData> {
    const [row] = await this.db.query<Omit<CharacterData, "accountId">>(
      "select zone, x, y from characters where account_id = $1", [accountId]);
    if (!row) throw new Error("ไม่พบตัวละครของบัญชีนี้");
    return { accountId, ...row };
  }

  async save(c: CharacterData): Promise<void> {
    await this.db.query("update characters set zone = $2, x = $3, y = $4, updated_at = now() where account_id = $1",
      [c.accountId, c.zone, c.x, c.y]);
  }
}
