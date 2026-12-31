import { type AuthContext, type Client, CloseCode, type Deferred, Room, ServerError } from "@colyseus/core";
import {
  CHAT_INTERVAL_MS, type ChatEvent, CLOSE, GAME_VERSION, GATE_RANGE, type GameMap, IDLE_MS, MAX_PLAYERS, type MoveInput, RECONNECT_SECONDS, TICK_RATE,
  ZONES, type ZoneId, distance, isBlocked, stepMove,
} from "@mmo/shared";
import { z } from "zod";
import type { SessionUser } from "../auth/accounts.ts";
import { readSessionCookie } from "../auth/routes.ts";
import { runAdminCommand } from "../chat/adminCommands.ts";
import type { CharacterData } from "../characters/repo.ts";
import { cleanChat, parseCommand } from "../chat/chat.ts";
import { type World, zoneOrTown } from "../world/World.ts";
import { InputQueue } from "./inputQueue.ts";
import { Player, ZoneState } from "./schema.ts";

const Axis = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
/** v: รุ่นของไคลเอนต์, tab: รหัสประจำแท็บ, auto: ต่อใหม่เองโดยผู้ใช้ไม่ได้กด */
const JoinOptions = z.object({ v: z.number().optional(), tab: z.string().max(64).optional(), auto: z.boolean().optional() }).catch({});
const Move = z.object({ seq: z.int().positive().max(0xffffffff), dx: Axis, dy: Axis });

export interface Seat {
  client: Client;
  tab: string | undefined;
  user: SessionUser;
  player: Player;
  character: CharacterData;
  inputs: InputQueue;
  lastActive: number;
  lastChat: number;
  reconnection?: Deferred<Client>;
}

export class ZoneRoom extends Room<{ state: ZoneState }> {
  static world: World;
  /** แต่ละพื้นที่มีห้องเดียวเสมอ ชื่อห้องคือรหัสพื้นที่ */
  map!: GameMap;

  state = new ZoneState();
  /** key คือ sessionId */
  readonly seats = new Map<string, Seat>();

  static async onAuth(_token: string, options: unknown, context: AuthContext): Promise<{ token: string }> {
    const token = readSessionCookie(context.headers.get("cookie"));
    const user = await ZoneRoom.world.services.accounts.bySession(token);
    if (!token || !user) throw new ServerError(401, "กรุณาเข้าสู่ระบบ");
    const seats = ZoneRoom.world.seats();
    const { v, tab, auto } = JoinOptions.parse(options);
    // แท็บเก่าที่เพิ่งตื่นต้องไม่แย่งที่จากแท็บที่ผู้เล่นใช้อยู่
    if (auto && seats.some((s) => s.user.accountId === user.accountId && s.tab !== tab)) {
      throw new ServerError(CLOSE.REPLACED, "บัญชีนี้ถูกเปิดจากที่อื่น");
    }
    // ไคลเอนต์ทุกรุ่นโหลดหน้าใหม่เมื่อได้ 401 จึงได้โค้ดและแผนที่ชุดเดียวกับเซิร์ฟเวอร์
    // ต้องตรวจหลังข้อบน เพราะหน้าที่โหลดใหม่จะเข้าแบบผู้ใช้กดเองและแย่งที่ได้
    if (v !== GAME_VERSION) throw new ServerError(401, "เกมอัปเดตแล้ว กรุณาโหลดหน้าใหม่");
    if (seats.length >= MAX_PLAYERS && !seats.some((s) => s.user.accountId === user.accountId)) {
      throw new ServerError(503, "โลกเต็มแล้ว ลองใหม่อีกครั้งภายหลัง");
    }
    return { token };
  }

  onCreate(): void {
    this.map = ZONES[this.roomName as ZoneId];
    ZoneRoom.world.rooms.set(this.map.id, this);
    this.autoDispose = this.map.id !== "town";
    this.patchRate = 1000 / TICK_RATE;
    this.maxMessagesPerSecond = 60;
    this.onMessage("move", (client, message: unknown) => {
      const seat = this.seats.get(client.sessionId);
      const move = Move.safeParse(message);
      if (!seat || !move.success) return;
      seat.lastActive = Date.now();
      seat.inputs.push(move.data as MoveInput);
    });
    this.onMessage("chat", (client, message: { text?: unknown } | null) => {
      const seat = this.seats.get(client.sessionId);
      const text = cleanChat(message?.text);
      if (seat && text) void this.handleChat(seat, text);
    });
    this.onMessage("use", (client) => {
      const seat = this.seats.get(client.sessionId);
      if (seat) this.useGate(seat);
    });
    this.onMessage("*", () => {});
    this.setFixedTimestep(() => this.tick(), TICK_RATE);
  }

  onDispose(): void {
    const { rooms } = ZoneRoom.world;
    if (rooms.get(this.map.id) === this) rooms.delete(this.map.id);
  }

  onUncaughtException(error: Error, method: string): void {
    // ห้าม log ตัว error ตรงๆ เพราะ Colyseus แนบโทเคนของผู้เล่นมาด้วย
    const cause = error.cause instanceof Error ? error.cause : error;
    console.error(`ห้อง ${this.roomName} ผิดพลาดใน ${method}:`, cause.stack ?? cause.message);
  }

  async onJoin(client: Client, options: unknown, auth: { token: string }): Promise<void> {
    const { accounts, saver } = ZoneRoom.world.services;
    // ตรวจซ้ำ เผื่อโดนแบนหรือถูกรีเซ็ตรหัสระหว่างจองที่นั่ง
    const user = await accounts.bySession(auth.token);
    if (!user) throw new ServerError(401, "กรุณาเข้าสู่ระบบ");
    // จองไว้ก่อนข้ามพื้นที่จากอีกแท็บ ห้องนี้จึงไม่ใช่ที่ที่ตัวละครอยู่แล้ว
    if (zoneOrTown(await saver.zoneOf(user.accountId)) !== this.map.id) throw new ServerError(CLOSE.WRONG_ZONE, "ตัวละครอยู่อีกพื้นที่");
    ZoneRoom.world.kickAccount(user.accountId, CLOSE.REPLACED);
    const saved = await saver.load(user.accountId);
    // อีกแท็บอาจเข้ามาระหว่างรอโหลด
    ZoneRoom.world.kickAccount(user.accountId, CLOSE.REPLACED);

    const position = saved.zone !== this.map.id || isBlocked(this.map, saved.x, saved.y) ? this.map.spawn : saved;
    const player = new Player({
      name: user.username, x: position.x, y: position.y, facing: "down", lastSeq: 0, online: true,
    });
    const { tab } = JoinOptions.parse(options);
    this.seats.set(client.sessionId, { client, tab, user, player, character: saved, inputs: new InputQueue(), lastActive: Date.now(), lastChat: 0 });
    this.state.players.set(client.sessionId, player);
  }

  onDrop(client: Client, code?: number): void {
    const seat = this.seats.get(client.sessionId);
    const lostNetwork = code === CloseCode.ABNORMAL_CLOSURE || code === CloseCode.GOING_AWAY || code === CloseCode.NO_STATUS_RECEIVED;
    if (!seat || !lostNetwork) return;
    seat.player.online = false;
    const reconnection = this.allowReconnection(client, RECONNECT_SECONDS);
    // หลุดก่อนเข้าห้องเสร็จหรือห้องกำลังปิด จะได้ Promise ที่ล้มเหลวทันที แล้ว onLeave ถูกเรียกตามมาเอง
    reconnection.catch(() => {});
    if ("reject" in reconnection) seat.reconnection = reconnection;
  }

  onReconnect(client: Client): void {
    const seat = this.seats.get(client.sessionId);
    if (!seat) throw new ServerError(CloseCode.FAILED_TO_RECONNECT, "ที่นั่งหมดอายุแล้ว");
    seat.client = client;
    seat.reconnection = undefined;
    seat.player.online = true;
  }

  async onLeave(client: Client): Promise<void> {
    await this.removeSeat(client.sessionId);
  }

  /** เอาบัญชีออกจากพื้นที่นี้ทันที รวมถึงตัวที่กำลังรอต่อเน็ตกลับ */
  kickAccount(accountId: string, closeCode: number): void {
    for (const [sessionId, seat] of this.seats) {
      if (seat.user.accountId !== accountId) continue;
      void this.removeSeat(sessionId);
      if (seat.reconnection) seat.reconnection.reject(new Error("ถูกแทนที่"));
      else seat.client.leave(closeCode);
    }
  }

  private async handleChat(seat: Seat, text: string): Promise<void> {
    const now = Date.now();
    const reply = (line: string) => seat.client.send("chat", { kind: "system", text: line } satisfies ChatEvent);
    seat.lastActive = now;
    if (now - seat.lastChat < CHAT_INTERVAL_MS) return reply("ส่งข้อความเร็วเกินไป รอสักครู่");
    seat.lastChat = now;

    const command = parseCommand(text);
    if (command) {
      if (!seat.user.isAdmin) return reply("ไม่มีสิทธิ์ใช้คำสั่งนี้");
      return reply(await runAdminCommand(command, {
        accounts: ZoneRoom.world.services.accounts,
        actor: seat.user,
        kick: (accountId, code) => ZoneRoom.world.kickAccount(accountId, code),
        setMuted: (accountId, until) => {
          for (const s of ZoneRoom.world.seats()) if (s.user.accountId === accountId) s.user.mutedUntil = until;
        },
      }));
    }

    const mutedMs = (seat.user.mutedUntil?.getTime() ?? 0) - now;
    if (mutedMs > 0) return reply(`คุณถูกปิดแชตอีก ${Math.ceil(mutedMs / 60_000)} นาที`);
    ZoneRoom.world.broadcastChat({ kind: "player", from: seat.user.username, text });
  }

  private useGate(seat: Seat): void {
    seat.lastActive = Date.now();
    const gate = this.map.gates.find((g) => g.to && distance(g, seat.player) <= GATE_RANGE);
    if (gate?.to) this.travel(seat, gate.to);
  }

  /** เซฟพื้นที่ใหม่ก่อนแล้วจึงปิดการเชื่อมต่อ ไคลเอนต์เข้าใหม่ตามเซฟ รีเฟรชจังหวะไหนก็ไม่ค้าง */
  private travel(seat: Seat, to: { zone: ZoneId; x: number; y: number }): void {
    ZoneRoom.world.services.saver.update({ ...seat.character, ...to });
    this.kickAccount(seat.user.accountId, CLOSE.TRAVEL);
  }

  private async removeSeat(sessionId: string): Promise<void> {
    const seat = this.seats.get(sessionId);
    if (!seat) return;
    this.seats.delete(sessionId);
    this.state.players.delete(sessionId);
    await ZoneRoom.world.services.saver.flush(seat.user.accountId);
  }

  private tick(): void {
    const now = Date.now();
    const online = ZoneRoom.world.onlineCount();
    if (this.state.online !== online) this.state.online = online;
    for (const seat of this.seats.values()) {
      if (now - seat.lastActive > IDLE_MS) {
        this.kickAccount(seat.user.accountId, CLOSE.IDLE);
        continue;
      }
      const moves = seat.inputs.take();
      if (moves.length === 0) continue;
      const { player } = seat;
      for (const { seq, dx, dy } of moves) {
        const next = stepMove(this.map, player, dx, dy);
        player.x = next.x;
        player.y = next.y;
        player.lastSeq = seq;
        if (dx !== 0) player.facing = dx > 0 ? "right" : "left";
        else if (dy !== 0) player.facing = dy > 0 ? "down" : "up";
      }
      ZoneRoom.world.services.saver.update({ ...seat.character, zone: this.map.id, x: player.x, y: player.y });
    }
  }
}
