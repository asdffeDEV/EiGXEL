import { matchMaker } from "@colyseus/core";
import { type ChatEvent, type ZoneId, isZoneId } from "@mmo/shared";
import type { Services } from "../app.ts";
import { usernameKey } from "../auth/accounts.ts";
import type { Seat, ZoneRoom } from "../rooms/ZoneRoom.ts";

/** ทุกพื้นที่ที่เปิดอยู่ และผู้เล่นทั้งหมดในนั้น */
export class World {
  readonly rooms = new Map<ZoneId, ZoneRoom>();
  private readonly opening = new Map<ZoneId, Promise<void>>();

  constructor(readonly services: Services) {}

  seats(): Seat[] {
    return [...this.rooms.values()].flatMap((room) => [...room.seats.values()]);
  }

  onlineCount(): number {
    return this.seats().filter((seat) => seat.player.online).length;
  }

  /** เอาบัญชีออกจากทุกพื้นที่ทันที รวมถึงตัวที่กำลังรอต่อเน็ตกลับ */
  kickAccount(accountId: string, closeCode: number): void {
    for (const room of this.rooms.values()) room.kickAccount(accountId, closeCode);
  }

  /** ผู้เล่นที่ออนไลน์และไม่ได้กำลังย้ายพื้นที่ คนที่กำลังย้ายเซฟไปแล้ว แก้อะไรตอนนั้นจะหาย */
  find(name: string): { room: ZoneRoom; seat: Seat } | undefined {
    for (const room of this.rooms.values()) {
      for (const seat of room.seats.values()) {
        if (usernameKey(seat.user.username) === usernameKey(name) && seat.player.online && !seat.leaving) return { room, seat };
      }
    }
    return undefined;
  }

  broadcastChat(event: ChatEvent): void {
    for (const room of this.rooms.values()) room.broadcast("chat", event);
  }

  /** เปิดห้องของพื้นที่ถ้ายังไม่มี เรียกพร้อมกันได้ห้องเดียว */
  async ensureZone(zone: ZoneId): Promise<void> {
    if (this.rooms.has(zone)) return;
    let opening = this.opening.get(zone);
    if (!opening) {
      opening = matchMaker.createRoom(zone, {}).then(() => {}).finally(() => this.opening.delete(zone));
      this.opening.set(zone, opening);
    }
    await opening;
  }

  /** พื้นที่ที่ตัวละครอยู่ตามเซฟ พร้อมเปิดห้องให้ */
  async enter(accountId: string): Promise<ZoneId> {
    const zone = zoneOrTown(await this.services.saver.zoneOf(accountId));
    await this.ensureZone(zone);
    return zone;
  }
}

/** เซฟจากรุ่นใหม่กว่าอาจอยู่ในพื้นที่ที่รุ่นนี้ไม่รู้จักหลัง Rollback */
export const zoneOrTown = (zone: string): ZoneId => (isZoneId(zone) ? zone : "town");
