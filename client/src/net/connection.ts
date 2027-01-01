import type { Room } from "@colyseus/sdk";
import { CLOSE, type ClosingEvent, type MonsterKind } from "@mmo/shared";

export interface PlayerView {
  name: string; x: number; y: number; facing: string; lastSeq: number; online: boolean;
  level: number; xp: number; hp: number; maxHp: number; mana: number; maxMana: number; dead: boolean; guarding: boolean; wounded: boolean;
  /** ว่าง = ยังไม่เลือกอาชีพ */
  job: string;
  awakens: number;
}
export interface MonsterView {
  kind: MonsterKind; level: number; x: number; y: number; facing: string; hp: number; maxHp: number; pose: string; slowed: boolean;
}
export type ZoneView = { players: Map<string, PlayerView>; monsters: Map<string, MonsterView>; online: number };
export type GameRoom = Room<any, ZoneView>;

export type CloseAction = "rejoin" | "travel" | "replaced" | "idle" | "banned";
export type Status = "connecting" | "online" | "reconnecting" | "travelling" | "replaced" | "idle" | "banned" | "signed_out";

const MAX_DELAY_MS = 10_000;
const LEAVE_TIMEOUT_MS = 1000;

export function closeAction(code: number): CloseAction {
  if (code === CLOSE.REPLACED) return "replaced";
  if (code === CLOSE.IDLE) return "idle";
  if (code === CLOSE.BANNED) return "banned";
  if (code === CLOSE.TRAVEL) return "travel";
  return "rejoin";
}

/** ดูแลการเข้าห้องและต่อใหม่ โดยหยุดเมื่อเซิร์ฟเวอร์ตั้งใจให้ออก */
export class Connection {
  private roomListeners: ((room: GameRoom) => void)[] = [];
  private statusListeners: ((status: Status, detail?: string) => void)[] = [];
  private room: GameRoom | undefined;
  private starting: Promise<void> | undefined;
  private stopped = false;

  constructor(private readonly join: (auto: boolean) => Promise<GameRoom>, private readonly wait: () => Promise<void>) {}

  onRoom(cb: (room: GameRoom) => void): void { this.roomListeners.push(cb); }
  onStatus(cb: (status: Status, detail?: string) => void): void { this.statusListeners.push(cb); }

  start(): Promise<void> {
    this.stopped = false;
    return this.run("connecting");
  }

  async stop(): Promise<void> {
    this.stopped = true;
    // สัญญาณปิดอาจมาไม่ถึง จึงไม่รอนาน
    await Promise.race([this.room?.leave(), new Promise((resolve) => setTimeout(resolve, LEAVE_TIMEOUT_MS))]);
  }

  private run(status: Status): Promise<void> {
    return (this.starting ??= this.connect(status).finally(() => { this.starting = undefined; }));
  }

  private async connect(status: Status): Promise<void> {
    this.setStatus(status);
    // ผู้ใช้ไม่ได้กดเอง เซิร์ฟเวอร์จึงไม่ให้แย่งที่จากแท็บอื่น
    const auto = status !== "connecting";
    for (let delay = 1000; !this.stopped; delay = Math.min(delay * 2, MAX_DELAY_MS)) {
      try {
        await this.wait();
        this.useRoom(await this.join(auto));
        return;
      } catch (error) {
        const { code, message } = error as { code?: number; message: string };
        if (code === 401) return this.setStatus("signed_out");
        if (code === CLOSE.REPLACED) return this.setStatus("replaced");
        this.setStatus(status, code === 503 ? message : undefined);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private useRoom(room: GameRoom): void {
    this.room = room;
    let dropped = false;
    const setDropped = (value: boolean) => {
      dropped = value;
      if (this.room === room) this.setStatus(value ? "reconnecting" : "online");
    };
    const end = (code: number) => {
      if (this.stopped || this.room !== room) return;
      this.room = undefined;
      const action = closeAction(code);
      if (action === "rejoin") void this.run("reconnecting");
      else if (action === "travel") void this.run("travelling");
      else this.setStatus(action);
    };
    /** ปิดฝั่งเราเองโดยไม่รอเซิร์ฟเวอร์ เพราะพร็อกซีของ Render ไม่ส่งสัญญาณปิดต่อ */
    const close = (code: number) => {
      end(code);
      room.reconnection.enabled = false;
      void room.leave(dropped);
    };
    room.onDrop(() => setDropped(true));
    room.onReconnect(() => setDropped(false));
    room.onLeave(end);
    room.onMessage("closing", ({ code }: ClosingEvent) => close(code));
    // มีรหัส = เซิร์ฟเวอร์ปฏิเสธการต่อกลับ ไม่มีรหัส = ยังติดต่อไม่ได้ ซึ่ง SDK ลองใหม่เอง
    room.onError((code) => { if (dropped && typeof code === "number") close(code); });
    for (const listener of this.roomListeners) listener(room);
    this.setStatus("online");
  }

  private setStatus(status: Status, detail?: string): void {
    for (const listener of this.statusListeners) listener(status, detail);
  }
}
