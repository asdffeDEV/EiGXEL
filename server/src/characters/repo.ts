import type { Item, Points } from "@mmo/shared";
import type { Db } from "../db/db.ts";
import { parseItems } from "./items.ts";
import { parsePoints } from "./points.ts";

/** hp และ mana เป็น null หมายถึงเต็ม xp นับภายในเลเวลปัจจุบัน */
export type CharacterData = {
  accountId: string; zone: string; x: number; y: number; level: number; xp: number; hp: number | null; mana: number | null;
  gold: number; potions: number;
  /** ห้ามแก้ในที่ เปลี่ยนแล้วสร้างใหม่ ห้องจึงรู้ว่าต้องเซฟ */
  items: readonly Item[];
  /** ของที่รุ่นนี้อ่านไม่ออก เก็บไว้เซฟกลับ */
  unknownItems: readonly unknown[];
  /** null = ยังไม่เลือก ค่าที่รุ่นนี้ไม่รู้จักเซฟกลับเหมือนเดิม */
  job: string | null;
  /** จำนวนครั้งที่ตื่นพลัง */
  awakens: number;
  /** ห้ามแก้ในที่ เหมือน items */
  points: Points;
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
    const [row] = await this.db.query<Omit<CharacterData, "accountId" | "items" | "unknownItems" | "points"> & { items: unknown; points: unknown; token: string }>(
      `update characters set save_token = save_token + 1 where account_id = $1
       returning zone, x, y, level, xp, hp, mana, gold, potions, items, job, awakens, points, save_token::text as token`, [accountId]);
    if (!row) throw new Error(NOT_FOUND);
    const { token, items, points, ...data } = row;
    return { data: { accountId, ...data, ...parseItems(items), points: parsePoints(points) }, token };
  }

  async save(c: CharacterData, token: string): Promise<boolean> {
    const rows = await this.db.query(
      `update characters set zone = $3, x = $4, y = $5, level = $6, xp = $7, hp = $8, mana = $9,
         gold = $10, potions = $11, items = $12::text::jsonb, job = $13, awakens = $14, points = $15::text::jsonb, updated_at = now()
       where account_id = $1 and save_token = $2::bigint returning id`,
      [c.accountId, token, c.zone, c.x, c.y, c.level, c.xp, c.hp, c.mana, c.gold, c.potions,
        // pg แปลงอาร์เรย์เป็นอาร์เรย์ของ PostgreSQL ไม่ใช่ JSON จึงต้องส่งเป็นข้อความ
        JSON.stringify([...c.items, ...c.unknownItems]), c.job, c.awakens, JSON.stringify(c.points)]);
    return rows.length > 0;
  }
}
