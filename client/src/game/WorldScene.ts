import { type GameMap, TICK_RATE, TILE, ZONES, type MoveInput, type ZoneId } from "@mmo/shared";
import * as Phaser from "phaser";
import type { GameRoom } from "../net/connection.ts";
import { Atmosphere } from "./Atmosphere.ts";
import { Avatar, loadKnight } from "./Avatar.ts";
import { cameraZoom } from "./camera.ts";
import type { Keyboard } from "./keyboard.ts";
import { MapView, loadTheme } from "./MapView.ts";
import { Predictor } from "./prediction.ts";
import { themeOf } from "./themes/index.ts";

const TICK_MS = 1000 / TICK_RATE;

export class WorldScene extends Phaser.Scene {
  /** false = หยุดเดินล่วงหน้า ใช้ตอนการเชื่อมต่อหลุด */
  online = false;
  readonly created: Promise<void>;
  private markCreated!: () => void;
  private failLoading!: (error: Error) => void;
  private room: GameRoom | undefined;
  private predictor: Predictor | undefined;
  private map: GameMap = ZONES.town;
  private view: MapView | undefined;
  private atmosphere: Atmosphere | undefined;
  private brightness = 50;
  private readonly avatars = new Map<string, Avatar>();
  private accumulator = 0;

  constructor(private readonly keyboard: Keyboard) {
    super("world");
    this.created = new Promise((resolve, reject) => { this.markCreated = resolve; this.failLoading = reject; });
  }

  preload(): void {
    this.load.on("loaderror", () => this.failLoading(new Error("โหลดภาพไม่สำเร็จ กำลังลองใหม่...")));
    for (const theme of new Set(Object.values(ZONES).map((zone) => themeOf(zone.theme)))) loadTheme(this, theme);
    loadKnight(this);
  }

  create(): void {
    if (this.load.totalFailed > 0) return;
    this.cameras.main.setRoundPixels(true);
    this.scale.on("resize", () => this.fit());
    this.markCreated();
  }

  /** รื้อฉากเดิมทั้งหมดแล้วสร้างพื้นที่ใหม่ */
  private showZone(zone: ZoneId): void {
    if (this.view && this.map.id === zone) return;
    this.view?.destroy();
    this.atmosphere?.destroy();
    this.map = ZONES[zone];
    const theme = themeOf(this.map.theme);
    this.view = new MapView(this, this.map, theme);
    this.atmosphere = new Atmosphere(this, this.map, theme, matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.atmosphere.brightness = this.brightness;
    this.cameras.main.setBounds(0, 0, this.map.width * TILE, this.map.height * TILE);
    this.fit();
  }

  private fit(): void {
    this.cameras.main.setZoom(cameraZoom(this.scale.width, this.scale.height, this.map));
    this.view?.setTextResolution(this.textResolution());
    for (const avatar of this.avatars.values()) avatar.setTextResolution(this.textResolution());
  }

  useRoom(room: GameRoom): void {
    for (const id of [...this.avatars.keys()]) this.removeAvatar(id);
    this.room = room;
    this.predictor = undefined;
    this.showZone(room.name as ZoneId);
    room.onStateChange((state) => {
      if (this.room !== room) return;
      const now = performance.now();
      state.players.forEach((player, id) => {
        if (id === room.sessionId) {
          this.predictor ??= new Predictor(this.map, player, player.lastSeq);
          this.predictor.reconcile(player, player.lastSeq);
        } else {
          this.avatars.get(id)?.track.push(player, now);
        }
      });
    });
  }

  setBrightness(value: number): void {
    this.brightness = value;
    if (this.atmosphere) this.atmosphere.brightness = value;
  }

  /** ตำแหน่งตัวเองตามที่เซิร์ฟเวอร์ยืนยัน */
  serverPosition(): { x: number; y: number } | undefined {
    const me = this.room?.state?.players?.get(this.room.sessionId);
    return me && { x: me.x, y: me.y };
  }

  override update(_time: number, delta: number): void {
    const { room, predictor } = this;
    if (!room?.state?.players || !predictor) return;

    // แท็บที่ถูกพักไว้นานไม่ต้องเดินย้อนหลังให้ครบ
    this.accumulator = Math.min(this.accumulator + delta, TICK_MS * 4);
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS;
      const { dx, dy } = this.online ? this.keyboard.direction() : { dx: 0 as const, dy: 0 as const };
      const input: MoveInput | null = predictor.tick(dx, dy);
      if (input) room.send("move", input);
    }

    const now = performance.now();
    const present = new Set<string>();
    room.state.players.forEach((player, id) => {
      present.add(id);
      const mine = id === room.sessionId;
      let avatar = this.avatars.get(id);
      if (!avatar) {
        avatar = new Avatar(this, player, mine, now);
        avatar.setTextResolution(this.textResolution());
        this.avatars.set(id, avatar);
      }
      const position = mine ? predictor.renderPosition(this.accumulator / TICK_MS) : avatar.track.at(now);
      avatar.place(player, position, now);
      if (mine) {
        this.cameras.main.centerOn(position.x, position.y);
        this.view?.update(position);
        this.atmosphere?.update(now, position);
      }
    });
    for (const id of [...this.avatars.keys()]) if (!present.has(id)) this.removeAvatar(id);
  }

  private textResolution(): number {
    return this.cameras.main.zoom * window.devicePixelRatio;
  }

  private removeAvatar(id: string): void {
    this.avatars.get(id)?.destroy();
    this.avatars.delete(id);
  }
}
