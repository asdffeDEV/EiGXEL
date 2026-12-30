import { SAVE_INTERVAL_MS } from "@mmo/shared";
import type { CharacterData, CharacterRepo } from "./repo.ts";

/** ข้อมูลที่ยังไม่ถึงฐานข้อมูลอยู่ใน pending จนกว่าจะเซฟสำเร็จ */
type Pending = { data: CharacterData; version: number };

export class CharacterSaver {
  private readonly pending = new Map<string, Pending>();
  private readonly queues = new Map<string, Promise<boolean>>();
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly repo: CharacterRepo) {}

  async load(accountId: string): Promise<CharacterData> {
    const pending = this.pending.get(accountId);
    return pending ? { ...pending.data } : this.repo.load(accountId);
  }

  update(character: CharacterData): void {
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
    if (!pending) return true;
    try {
      await this.repo.save(pending.data);
    } catch (error) {
      console.error(`เซฟตัวละครของบัญชี ${accountId} ไม่สำเร็จ จะลองใหม่:`, error instanceof Error ? error.message : error);
      return false;
    }
    if (this.pending.get(accountId)?.version === pending.version) this.pending.delete(accountId);
    return true;
  }
}
