import { type AuthContext, type Client, CloseCode, type Deferred, Room, ServerError } from "@colyseus/core";
import {
  CHAT_INTERVAL_MS, type ChatEvent, CLOSE, type ClosingEvent, GAME_VERSION, GATE_RANGE, type GameMap, IDLE_MS, MAX_PLAYERS, type MoveInput, RECONNECT_SECONDS, TICK_RATE,
  TOWN, ZONES, type ZoneId, distance, isBlocked,
} from "@mmo/shared";
import { z } from "zod";
import type { SessionUser } from "../auth/accounts.ts";
import { readSessionCookie } from "../auth/routes.ts";
import { runAdminCommand } from "../chat/adminCommands.ts";
import type { CharacterData } from "../characters/repo.ts";
import { cleanChat, parseCommand } from "../chat/chat.ts";
import { FieldCombat } from "../combat/FieldCombat.ts";
import { Fighter } from "../combat/Fighter.ts";
import { type World, zoneOrTown } from "../world/World.ts";
import { InputQueue } from "./inputQueue.ts";
import { MonsterState, Player, ZoneState } from "./schema.ts";

const Axis = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
/** v: รุ่นของไคลเอนต์, tab: รหัสประจำแท็บ, auto: ต่อใหม่เองโดยผู้ใช้ไม่ได้กด */
const JoinOptions = z.object({ v: z.number().optional(), tab: z.string().max(64).optional(), auto: z.boolean().optional() }).catch({});
const Move = z.object({ seq: z.int().positive().max(0xffffffff), dx: Axis, dy: Axis, dash: z.number().optional() });

const Aim = z.object({ angle: z.number(), attacking: z.boolean() });
const Skill = z.object({ slot: z.union([z.literal(1), z.literal(3)]), angle: z.number() });
/** นอนอยู่ก่อนกลับเมือง */
const DEATH_MS = 3000;
/** รอเซฟก่อนย้ายพื้นที่นานสุดเท่านี้ */
const TRAVEL_SAVE_MS = 3000;

export interface Seat {
  client: Client;
  tab: string | undefined;
  user: SessionUser;
  player: Player;
  fighter: Fighter;
  /** ค่าล่าสุดที่ส่งให้ตัวเซฟ */
  character: CharacterData;
  leaveAt?: number;
  /** กำลังรอเซฟก่อนย้ายพื้นที่ ตัวละครหยุดนิ่งและไม่มีใครทำอะไรได้ */
  leaving?: boolean;
  inputs: InputQueue;
  lastActive: number;
  lastChat: number;
  reconnection?: Deferred<Client>;
}

export class ZoneRoom extends Room<{ state: ZoneState }> {
  static world: World;
  /** แต่ละพื้นที่มีห้องเดียวเสมอ ชื่อห้องคือรหัสพื้นที่ */
  map!: GameMap;
  combat!: FieldCombat;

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
    this.combat = new FieldCombat(this.map, { random: Math.random });
    ZoneRoom.world.rooms.set(this.map.id, this);
    this.autoDispose = this.map.id !== "town";
    this.patchRate = 1000 / TICK_RATE;
    this.maxMessagesPerSecond = 60;
    this.onMessage("move", (client, message: unknown) => {
      const seat = this.seats.get(client.sessionId);
      const move = Move.safeParse(message);
      if (!seat || seat.leaving || !move.success) return;
      seat.lastActive = Date.now();
      seat.inputs.push(move.data as MoveInput);
    });
    this.onMessage("aim", (client, message: unknown) => {
      const seat = this.seats.get(client.sessionId);
      const aim = Aim.safeParse(message);
      if (!seat || seat.leaving || !aim.success) return;
      seat.lastActive = Date.now();
      Object.assign(seat.fighter, aim.data);
    });
    this.onMessage("skill", (client, message: unknown) => {
      const seat = this.seats.get(client.sessionId);
      const skill = Skill.safeParse(message);
      if (!seat || seat.leaving || !skill.success) return;
      seat.lastActive = Date.now();
      seat.fighter.castSkill(skill.data.slot, skill.data.angle, Date.now());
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

  onBeforeShutdown(): void {
    this.broadcast("closing", { code: CloseCode.SERVER_SHUTDOWN } satisfies ClosingEvent);
    super.onBeforeShutdown();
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
    const fighter = new Fighter({ ...saved, id: client.sessionId, x: position.x, y: position.y });
    const player = new Player({ name: user.username, lastSeq: 0, online: true, ...visible(fighter) });
    const { tab } = JoinOptions.parse(options);
    this.seats.set(client.sessionId, { client, tab, user, player, fighter, character: saved, inputs: new InputQueue(), lastActive: Date.now(), lastChat: 0 });
    this.state.players.set(client.sessionId, player);
  }

  onDrop(client: Client, code?: number): void {
    const seat = this.seats.get(client.sessionId);
    const lostNetwork = code === CloseCode.ABNORMAL_CLOSURE || code === CloseCode.GOING_AWAY || code === CloseCode.NO_STATUS_RECEIVED;
    if (!seat || !lostNetwork) return;
    seat.player.online = seat.fighter.online = false;
    seat.fighter.attacking = false;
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
    seat.player.online = seat.fighter.online = true;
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
      else {
        seat.client.send("closing", { code: closeCode } satisfies ClosingEvent);
        seat.client.leave(closeCode);
      }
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
    if (seat.fighter.dead || seat.leaving) return;
    const gate = this.map.gates.find((g) => g.to && distance(g, seat.player) <= GATE_RANGE);
    if (gate?.to) void this.travel(seat, gate.to);
  }

  /**
   * เซฟพื้นที่ใหม่ให้ถึงฐานข้อมูลก่อนแล้วจึงปิดการเชื่อมต่อ เพราะตอน deploy ไคลเอนต์อาจเข้าใหม่ที่เซิร์ฟเวอร์อีกตัว
   * ฐานข้อมูลช้าก็ไปต่อ ข้อมูลยังค้างใน process นี้
   */
  private async travel(seat: Seat, to: { zone: ZoneId; x: number; y: number }): Promise<void> {
    const { saver } = ZoneRoom.world.services;
    seat.leaving = true;
    saver.update({ ...this.snapshot(seat), ...to });
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([saver.flush(seat.user.accountId), new Promise((resolve) => { timer = setTimeout(resolve, TRAVEL_SAVE_MS); })]);
    clearTimeout(timer);
    if (this.seats.get(seat.client.sessionId) === seat) this.kickAccount(seat.user.accountId, CLOSE.TRAVEL);
  }

  /** ค่าที่ควรเซฟตอนนี้ คนตายเซฟเป็นฟื้นในเมืองแล้วเสมอ */
  private snapshot({ fighter, character: { gold, potions, items, unknownItems } }: Seat): CharacterData {
    const { accountId, x, y, level, xp, hp, mana } = fighter;
    const kept = { accountId, level, xp, gold, potions, items, unknownItems };
    return fighter.dead
      ? { ...kept, zone: TOWN.id, ...TOWN.spawn, hp: null, mana: null }
      : { ...kept, zone: this.map.id, x, y, hp, mana };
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
      const { fighter, player } = seat;
      for (const input of seat.inputs.take()) {
        player.lastSeq = input.seq;
        fighter.step(this.map, input, now);
      }
    }

    const events = this.combat.tick(now, [...this.seats.values()].filter((seat) => !seat.leaving).map((seat) => seat.fighter));
    if (events.length > 0) this.broadcast("fx", events);
    this.copyMonsters();
    // คนที่กำลังย้ายเซฟเป็นพื้นที่ใหม่แล้ว ห้ามเขียนทับ
    for (const seat of this.seats.values()) if (!seat.leaving) this.settle(seat, now);
  }

  /** ส่งผลของ tick นี้ให้ไคลเอนต์และตัวเซฟ */
  private settle(seat: Seat, now: number): void {
    const { fighter, character } = seat;
    const { saver } = ZoneRoom.world.services;
    assignChanged(seat.player, visible(fighter));
    const next = this.snapshot(seat);
    const changed = (Object.keys(next) as (keyof CharacterData)[]).some((key) => next[key] !== character[key]);
    if (changed) {
      seat.character = next;
      saver.update(next);
      // เลเวล ของ และความตายต้องไม่หายแม้เซิร์ฟเวอร์ล่มก่อนรอบเซฟถัดไป
      if ((["level", "zone", "items", "potions"] as const).some((key) => next[key] !== character[key])) void saver.flush(next.accountId);
    }
    if (!fighter.dead) return;
    seat.leaveAt ??= now + DEATH_MS;
    if (now >= seat.leaveAt) this.kickAccount(seat.user.accountId, CLOSE.TRAVEL);
  }

  private copyMonsters(): void {
    const { monsters } = this.state;
    for (const id of [...monsters.keys()]) if (!this.combat.monsters.has(id)) monsters.delete(id);
    for (const [id, m] of this.combat.monsters) {
      const seen = monsters.get(id);
      const values = { x: m.x, y: m.y, facing: m.facing, hp: m.hp, pose: m.pose };
      if (seen) assignChanged(seen, values);
      else monsters.set(id, new MonsterState({ kind: m.kind, level: m.level, maxHp: m.stats.hp, ...values }));
    }
  }
}

/** ค่าของนักสู้ที่ส่งให้ไคลเอนต์ HP ปัดขึ้นเพื่อไม่ให้คนที่ยังรอดเห็นเป็น 0 */
const visible = (f: Fighter) => ({
  x: f.x, y: f.y, facing: f.facing, guarding: f.guarding, level: f.level, xp: f.xp, hp: Math.ceil(f.hp), maxHp: f.stats.hp, mana: Math.floor(f.mana), maxMana: f.stats.mana, dead: f.dead,
});

/** เขียนเฉพาะค่าที่เปลี่ยน เพื่อไม่ให้ Colyseus ส่งค่าเดิมซ้ำ */
function assignChanged<T extends object>(target: T, values: Partial<T>): void {
  for (const key of Object.keys(values) as (keyof T)[]) if (target[key] !== values[key]) target[key] = values[key]!;
}
