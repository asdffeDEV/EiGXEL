import { SAVE_INTERVAL_MS } from "@mmo/shared";
import type { CharacterData, CharacterRepo } from "./repo.ts";

/** ข้อมูลที่ยังไม่ถึงฐานข้อมูลอยู่ใน pending จนกว่าจะเซฟสำเร็จ */
type Pending = { data: CharacterData; version: number };

export class CharacterSaver {
  private readonly pending = new Map<string, Pending>();
  private readonly queues = new Map<string, Promise<boolean>>();
  /** สิทธิ์เซฟที่ถืออยู่ ไม่มี = เซิร์ฟเวอร์อื่นยึดไปแล้ว หรือยังไม่ได้โหลด */
  private readonly tokens = new Map<string, string>();
  private lost: (accountId: string) => void = () => {};
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly repo: CharacterRepo) {}

  async load(accountId: string): Promise<CharacterData> {
    const pending = this.pending.get(accountId);
    if (pending) return { ...pending.data };
    const { data, token } = await this.repo.claim(accountId);
    this.tokens.set(accountId, token);
    return data;
  }

  async zoneOf(accountId: string): Promise<string> {
    return this.pending.get(accountId)?.data.zone ?? this.repo.peekZone(accountId);
  }

  /** เรียกเมื่อเซฟไม่ได้เพราะบัญชีไปเล่นบนเซิร์ฟเวอร์อื่นแล้ว เช่นตอน deploy ที่สองตัวซ้อนกัน */
  onLost(callback: (accountId: string) => void): void { this.lost = callback; }

  update(character: CharacterData): void {
    if (!this.tokens.has(character.accountId)) return;
    const version = (this.pending.get(character.accountId)?.version ?? 0) + 1;
    this.pending.set(character.accountId, { data: { ...character }, version });
  }

  /** ต่อคิวการเซฟของบัญชีเดียวกัน ค่าเก่าจึงเขียนทับค่าใหม่ไม่ได้ */
  flush(accountId: string): Promise<boolean> {
    const next = (this.queues.get(accountId) ?? Promise.resolve(true)).then(() => this.saveNow(accountId));
    this.queues.set(accountId, next);
    void next.then(() => {
      if (this.queues.get(accountId) === next) this.queues.delete(accountId);
    });
    return next;
  }

  async flushAll(): Promise<boolean> {
    const results = await Promise.all([...this.pending.keys()].map((id) => this.flush(id)));
    return results.every(Boolean);
  }

  start(): void {
    this.timer ??= setInterval(() => void this.flushAll(), SAVE_INTERVAL_MS);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private async saveNow(accountId: string): Promise<boolean> {
    const pending = this.pending.get(accountId);
    const token = this.tokens.get(accountId);
    if (!pending || !token) return true;
    try {
      if (!(await this.repo.save(pending.data, token))) {
        this.tokens.delete(accountId);
        this.pending.delete(accountId);
        this.lost(accountId);
        return true;
      }
    } catch (error) {
      console.error(`เซฟตัวละครของบัญชี ${accountId} ไม่สำเร็จ จะลองใหม่:`, error instanceof Error ? error.message : error);
      return false;
    }
    if (this.pending.get(accountId)?.version === pending.version) this.pending.delete(accountId);
    return true;
  }
}
