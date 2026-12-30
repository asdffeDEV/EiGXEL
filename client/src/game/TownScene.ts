import { TICK_RATE, TILE, TOWN, type MoveInput } from "@mmo/shared";
import * as Phaser from "phaser";
import type { GameRoom, PlayerView } from "../net/connection.ts";
import { Interpolator } from "./interpolation.ts";
import type { Keyboard } from "./keyboard.ts";
import { Predictor } from "./prediction.ts";
import { TREE_BASE, TREE_TOP, groundFrame, objectFrame } from "./tiles.ts";

const TICK_MS = 1000 / TICK_RATE;
const ZOOM = 3;
/** อัศวินใน tiny-dungeon.png */
const KNIGHTS = [96, 97, 98];
const WATER = 0x3aa7dc, SHORE = 0x2f6f8f, STONE = 0xc0cbdc, OUTLINE = 0x3f2832;

interface Avatar {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  track: Interpolator;
  walkedAt: number;
}

export class TownScene extends Phaser.Scene {
  /** false = หยุดเดินล่วงหน้า ใช้ตอนการเชื่อมต่อหลุด */
  online = false;
  readonly created: Promise<void>;
  private markCreated!: () => void;
  private room: GameRoom | undefined;
  private predictor: Predictor | undefined;
  private readonly avatars = new Map<string, Avatar>();
  private accumulator = 0;

  constructor(private readonly keyboard: Keyboard) {
    super("town");
    this.created = new Promise((resolve) => { this.markCreated = resolve; });
  }

  preload(): void {
    this.load.spritesheet("town", "/art/tiny-town.png", { frameWidth: TILE, frameHeight: TILE });
    this.load.spritesheet("dungeon", "/art/tiny-dungeon.png", { frameWidth: TILE, frameHeight: TILE });
  }

  create(): void {
    this.drawMap();
    const camera = this.cameras.main;
    camera.setBounds(0, 0, TOWN.width * TILE, TOWN.height * TILE).setRoundPixels(true);
    const fit = () => {
      // จอที่กว้างกว่าแผนที่ให้ขยายเพิ่ม จะได้ไม่เห็นขอบว่าง
      const cover = Math.max(this.scale.width / (TOWN.width * TILE), this.scale.height / (TOWN.height * TILE));
      camera.setZoom(Math.max(ZOOM, Math.ceil(cover)));
    };
    this.scale.on("resize", fit);
    fit();
    this.markCreated();
  }

  useRoom(room: GameRoom): void {
    for (const id of [...this.avatars.keys()]) this.removeAvatar(id);
    this.room = room;
    this.predictor = undefined;
    room.onStateChange((state) => {
      if (this.room !== room) return;
      const now = performance.now();
      state.players.forEach((player, id) => {
        if (id === room.sessionId) {
          this.predictor ??= new Predictor(TOWN, player, player.lastSeq);
          this.predictor.reconcile(player, player.lastSeq);
        } else {
          this.avatars.get(id)?.track.push(player, now);
        }
      });
    });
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
      const avatar = this.avatars.get(id) ?? this.addAvatar(id, player, now);
      const position = mine ? predictor.renderPosition(this.accumulator / TICK_MS) : avatar.track.at(now);
      this.place(avatar, player, position, now);
      if (mine) this.cameras.main.centerOn(position.x, position.y);
    });
    for (const id of [...this.avatars.keys()]) if (!present.has(id)) this.removeAvatar(id);
  }

  private place(avatar: Avatar, player: PlayerView, { x, y }: { x: number; y: number }, now: number): void {
    const { sprite, shadow, label } = avatar;
    const moved = Math.abs(shadow.x - x) + Math.abs(shadow.y - (y + 3)) > 0.05;
    if (moved) avatar.walkedAt = now;
    const walking = now - avatar.walkedAt < 100;
    const alpha = player.online ? 1 : 0.5;
    shadow.setPosition(x, y + 3).setDepth(y - 1);
    sprite.setPosition(x, y + 4 - (walking ? Math.abs(Math.sin(now / 70)) * 2 : 0)).setDepth(y).setAlpha(alpha);
    if (player.facing === "left") sprite.setFlipX(true);
    if (player.facing === "right") sprite.setFlipX(false);
    label.setPosition(x, y - 13).setAlpha(alpha);
  }

  private addAvatar(id: string, player: PlayerView, now: number): Avatar {
    const mine = id === this.room?.sessionId;
    const hash = [...player.name].reduce((sum, c) => sum + c.codePointAt(0)!, 0);
    const track = new Interpolator();
    track.push(player, now);
    const avatar: Avatar = {
      track,
      walkedAt: 0,
      shadow: this.add.ellipse(player.x, player.y + 3, 10, 4, 0x000000, 0.25),
      sprite: this.add.image(player.x, player.y, "dungeon", KNIGHTS[hash % KNIGHTS.length]).setOrigin(0.5, 1),
      label: this.add.text(player.x, player.y, player.name, {
        fontFamily: "Noto Sans Thai, Leelawadee UI, Thonburi, Tahoma, sans-serif",
        fontSize: "6px", color: mine ? "#ffd977" : "#ffffff", stroke: "#1b1a21", strokeThickness: 1.5,
        padding: { top: 2, bottom: 1 },
      }).setOrigin(0.5, 1).setResolution(ZOOM * window.devicePixelRatio).setDepth(100_000),
    };
    this.avatars.set(id, avatar);
    return avatar;
  }

  private removeAvatar(id: string): void {
    const avatar = this.avatars.get(id);
    this.avatars.delete(id);
    avatar?.sprite.destroy();
    avatar?.shadow.destroy();
    avatar?.label.destroy();
  }

  private drawMap(): void {
    const water = this.add.graphics().setDepth(-1);
    for (let y = 0; y < TOWN.height; y++) {
      for (let x = 0; x < TOWN.width; x++) {
        const [px, py] = [x * TILE, y * TILE];
        this.add.image(px, py, "town", groundFrame(TOWN, x, y)).setOrigin(0).setDepth(-2);
        const frame = objectFrame(TOWN, x, y);
        // ความลึกคือขอบล่างของของชิ้นนั้น ตัวละครที่ยืนต่ำกว่าจึงบังอยู่ด้านหน้า
        if (frame !== null) this.add.image(px, py, "town", frame).setOrigin(0).setDepth(py + TILE - 2);
        if (frame === TREE_BASE) this.add.image(px, py - TILE, "town", TREE_TOP).setOrigin(0).setDepth(py + TILE - 2);
        if (TOWN.tiles[y * TOWN.width + x] === "~") this.drawWater(water, x, y);
      }
    }
    const fountain = TOWN.tiles.indexOf("O");
    this.drawFountain((fountain % TOWN.width) * TILE, Math.floor(fountain / TOWN.width) * TILE);
  }

  private drawWater(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const dry = (dx: number, dy: number) => TOWN.tiles[(y + dy) * TOWN.width + x + dx] !== "~";
    const [px, py] = [x * TILE, y * TILE];
    g.fillStyle(WATER).fillRect(px, py, TILE, TILE);
    g.fillStyle(SHORE);
    if (dry(0, -1)) g.fillRect(px, py, TILE, 3);
    if (dry(0, 1)) g.fillRect(px, py + TILE - 1, TILE, 1);
    if (dry(-1, 0)) g.fillRect(px, py, 1, TILE);
    if (dry(1, 0)) g.fillRect(px + TILE - 1, py, 1, TILE);
    if ((x * 5 + y * 3) % 4 === 0) g.fillStyle(0xffffff, 0.55).fillRect(px + 4, py + 7, 5, 1).fillRect(px + 7, py + 10, 4, 1);
  }

  private drawFountain(x: number, y: number): void {
    const g = this.add.graphics().setDepth(y + TILE * 2 - 2);
    g.fillStyle(OUTLINE).fillRoundedRect(x, y, 32, 32, 6);
    g.fillStyle(STONE).fillRoundedRect(x + 1, y + 1, 30, 29, 5);
    g.fillStyle(SHORE).fillRoundedRect(x + 5, y + 5, 22, 20, 4);
    g.fillStyle(WATER).fillRoundedRect(x + 5, y + 7, 22, 18, 4);
    g.fillStyle(OUTLINE).fillRect(x + 12, y + 5, 8, 14);
    g.fillStyle(STONE).fillRect(x + 13, y + 6, 6, 12);
    g.fillStyle(0xffffff, 0.8).fillRect(x + 14, y + 3, 4, 3).fillRect(x + 9, y + 10, 2, 5).fillRect(x + 21, y + 10, 2, 5);
  }
}
