import {
  type Points,
  ATTACK, type FxEvent, GATE_RANGE, type GameMap, type HealEvent, type LootEvent, type Job, type SkillSlot, type Stats, attackIntervalMs, distance, TICK_RATE, TILE, ZONES, type MoveInput, type Vec, type ZoneId, facingOf, jobOf,
} from "@mmo/shared";
import * as Phaser from "phaser";
import type { GameRoom, PlayerView } from "../net/connection.ts";
import { formatNumber } from "../ui/format.ts";
import { gainText } from "../ui/itemText.ts";
import type { Aim } from "./aim.ts";
import type { AutoAttack } from "./autoAttack.ts";
import { Atmosphere } from "./Atmosphere.ts";
import { auraOf } from "./aura.ts";
import { Avatar, loadHeroes } from "./Avatar.ts";
import { cameraZoom } from "./camera.ts";
import { Creature, loadCreatures } from "./Creature.ts";
import { Effects } from "./Effects.ts";
import { FloatingText } from "./FloatingText.ts";
import type { Keyboard } from "./keyboard.ts";
import { MapView, loadMerchant, loadTheme } from "./MapView.ts";
import { Predictor } from "./prediction.ts";
import { ShotView } from "./ShotView.ts";
import { Skills, skillAngle } from "./skills.ts";
import { themeOf } from "./themes/index.ts";

const TICK_MS = 1000 / TICK_RATE;
const AIM_INTERVAL_MS = 100;
/** เล็งจากกลางตัว ไม่ใช่เท้า เพราะผู้เล่นชี้ที่ตัวมอนสเตอร์ */
const CHEST = 8;

export class WorldScene extends Phaser.Scene {
  private connected = false;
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
  private skills = new Skills();
  private readonly creatures = new Map<string, Creature>();
  private corpses: Creature[] = [];
  /** มอนสเตอร์ที่ตายแล้วแต่อาจยังอยู่ใน state อีกชั่วครู่ */
  private readonly dead = new Set<string>();
  private floating!: FloatingText;
  private effects!: Effects;
  private shots!: ShotView;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private sentAim = { attacking: false, angle: 0, at: -Infinity };
  private nextSwing = 0;
  private facing = "down";
  private stats: Stats | undefined;
  private points: Points = {};

  constructor(private readonly keyboard: Keyboard, private readonly aim: Aim, private readonly auto: AutoAttack) {
    super("world");
    aim.onRelease(() => this.stopAttack());
    auto.onStop(() => { if (!aim.attacking) this.stopAttack(); });
    this.created = new Promise((resolve, reject) => { this.markCreated = resolve; this.failLoading = reject; });
  }

  preload(): void {
    this.load.on("loaderror", () => this.failLoading(new Error("โหลดภาพไม่สำเร็จ กำลังลองใหม่...")));
    for (const theme of new Set(Object.values(ZONES).map((zone) => themeOf(zone.theme)))) loadTheme(this, theme);
    loadHeroes(this);
    loadMerchant(this);
    loadCreatures(this);
  }

  create(): void {
    if (this.load.totalFailed > 0) return;
    this.cameras.main.setRoundPixels(true);
    this.floating = new FloatingText(this, this.calm);
    this.effects = new Effects(this, this.calm);
    this.shots = new ShotView(this, (at, kind, burst) => {
      if (burst) this.effects.burst(at, burst);
      else this.effects.spark(at, kind === "bolt" ? 0xc9a8ff : 0xf0dca8);
    });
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
    this.atmosphere = new Atmosphere(this, this.map, theme, this.calm);
    this.atmosphere.brightness = this.brightness;
    this.cameras.main.setBounds(0, 0, this.map.width * TILE, this.map.height * TILE);
    this.fit();
  }

  private fit(): void {
    this.cameras.main.setZoom(cameraZoom(this.scale.width, this.scale.height, this.map));
    this.view?.setTextResolution(this.textResolution());
    for (const being of [...this.avatars.values(), ...this.creatures.values()]) being.setTextResolution(this.textResolution());
  }

  /** false = หยุดเดินล่วงหน้า ใช้ตอนการเชื่อมต่อหลุด */
  get online(): boolean { return this.connected; }
  set online(value: boolean) {
    this.connected = value;
    // เซิร์ฟเวอร์หยุดฟันให้ตอนหลุด ต้องบอกใหม่ถ้ายังกดค้าง
    this.sentAim = { attacking: false, angle: 0, at: -Infinity };
  }

  useRoom(room: GameRoom): void {
    for (const id of [...this.avatars.keys()]) this.removeAvatar(id);
    for (const creature of [...this.creatures.values(), ...this.corpses]) creature.destroy();
    this.creatures.clear();
    this.corpses = [];
    this.dead.clear();
    this.shots.clear();
    this.skills = new Skills();
    this.setStats(this.stats, this.points);
    this.facing = "down";
    this.room = room;
    this.predictor = undefined;
    room.onMessage("fx", (events: FxEvent[]) => { if (this.room === room) for (const event of events) this.play(event, performance.now()); });
    this.showZone(room.name as ZoneId);
    let awakens: number | undefined;
    room.onStateChange((state) => {
      if (this.room !== room) return;
      const now = performance.now();
      state.players.forEach((player, id) => {
        if (id === room.sessionId) {
          this.predictor ??= new Predictor(this.map, player, player.lastSeq);
          this.predictor.job = jobOf(player.job);
          this.skills.setJob(this.predictor.job);
          if (awakens !== undefined && awakens !== player.awakens) this.skills.clear();
          awakens = player.awakens;
          this.predictor.reconcile(player, player.lastSeq);
        } else {
          this.avatars.get(id)?.track.push(player, now);
        }
      });
      state.monsters.forEach((monster, id) => this.creatures.get(id)?.track.push(monster, now));
    });
  }

  setBrightness(value: number): void {
    this.brightness = value;
    if (this.atmosphere) this.atmosphere.brightness = value;
  }

  /** ค่าพลังรวมของที่ใส่ ใช้กับจังหวะฟันและคูลดาวน์ที่เห็น */
  setStats(stats: Stats | undefined, points: Points): void {
    this.stats = stats;
    this.points = points;
    this.skills.haste = stats?.haste ?? 0;
    this.skills.points = points;
  }

  /** ยืนใกล้พ่อค้าพอที่จะซื้อขายได้ */
  get nearShop(): boolean { return this.near(this.map.shop); }
  get nearAltar(): boolean { return this.near(this.map.altar); }
  get nearAnvil(): boolean { return this.near(this.map.anvil); }

  private near(spot: Vec | undefined): boolean {
    const { me } = this;
    return !!me && !!spot && !me.dead && distance(spot, me) <= GATE_RANGE;
  }

  /** กดปุ่มสกิล */
  useSkill(slot: SkillSlot): void {
    const me = this.me;
    if (!me || me.dead || !this.online) return;
    const { attacking, angle: swing } = this.sentAim;
    const angle = skillAngle(slot, this.keyboard.direction(), attacking ? swing : undefined, this.facing, this.job);
    if (slot === 2) this.skills.pressDash(angle, performance.now());
    else this.room!.send("skill", { slot, angle });
  }

  cooldown(slot: SkillSlot): number { return this.skills.remaining(slot, performance.now()); }

  private get job(): Job { return jobOf(this.me?.job ?? null); }

  private get me(): PlayerView | undefined { return this.room?.state?.players?.get(this.room.sessionId); }

  /** ตำแหน่งตัวเองตามที่เซิร์ฟเวอร์ยืนยัน */
  serverPosition(): { x: number; y: number } | undefined {
    const { me } = this;
    return me && { x: me.x, y: me.y };
  }

  override update(_time: number, delta: number): void {
    const { room, predictor } = this;
    const { me } = this;
    if (!room?.state?.players || !predictor || !me) return;
    const now = performance.now();
    const canAct = this.online && !me.dead;

    // แท็บที่ถูกพักไว้นานไม่ต้องเดินย้อนหลังให้ครบ
    this.accumulator = Math.min(this.accumulator + delta, TICK_MS * 4);
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS;
      const { dx, dy } = canAct ? this.keyboard.direction() : { dx: 0 as const, dy: 0 as const };
      const dash = canAct ? this.skills.nextDash(me, now) : undefined;
      if (dash !== undefined) {
        // กระโดดถอยยังหันหน้าหาศัตรู
        if (this.job !== "archer") this.facing = facingOf(Math.cos(dash), Math.sin(dash));
        this.effects.ghost(predictor.renderPosition(1), this.job, this.facing);
      } else if (dx !== 0) this.facing = dx > 0 ? "right" : "left";
      else if (dy !== 0) this.facing = dy > 0 ? "down" : "up";
      const input: MoveInput | null = predictor.tick(dx, dy, dash);
      if (input) room.send("move", input);
    }
    // กดเมาส์ค้างอยู่ให้ฟันตามเมาส์ก่อนออโต้เสมอ
    const auto = canAct && !this.aim.attacking ? this.auto.target(predictor.renderPosition(1), room.state.monsters.values(), this.job, this.map) : undefined;
    this.attack(canAct && (this.aim.attacking || auto !== undefined), now, auto);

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
      avatar.place(player, position, now, mine ? this.facing : player.facing);
      if (mine) {
        this.cameras.main.centerOn(position.x, position.y);
        this.view?.update(position);
        this.atmosphere?.update(now, position);
      }
    });
    for (const id of [...this.avatars.keys()]) if (!present.has(id)) this.removeAvatar(id);
    this.updateCreatures(room, now);
    this.shots.update(now);
    this.floating.update(now);
  }

  private updateCreatures(room: GameRoom, now: number): void {
    const { monsters } = room.state;
    monsters.forEach((view, id) => {
      if (this.dead.has(id)) return;
      let creature = this.creatures.get(id);
      if (!creature) {
        creature = new Creature(this, view, now);
        creature.setTextResolution(this.textResolution());
        this.creatures.set(id, creature);
      }
      creature.place(view, now);
    });
    for (const [id, creature] of this.creatures) {
      if (monsters.has(id)) continue;
      creature.destroy();
      this.creatures.delete(id);
    }
    for (const id of this.dead) if (!monsters.has(id)) this.dead.delete(id);
    this.corpses = this.corpses.filter((corpse) => {
      if (!corpse.isGone(now)) return corpse.placeCorpse(now), true;
      corpse.destroy();
      return false;
    });
  }

  /** ส่งทิศฟันเมื่อเปลี่ยน และเล่นท่าของตัวเองทันทีโดยไม่รอเซิร์ฟเวอร์ */
  private attack(attacking: boolean, now: number, auto: number | undefined): void {
    const { sentAim } = this;
    if (!attacking && !sentAim.attacking) return;
    const angle = auto ?? this.aimAngle();
    const turned = Math.abs(Math.sin((angle - sentAim.angle) / 2)) > 0.02;
    if (attacking !== sentAim.attacking || (turned && now - sentAim.at >= AIM_INTERVAL_MS)) {
      this.room!.send("aim", { angle, attacking });
      this.sentAim = { attacking, angle, at: now };
    }
    if (!attacking) return;
    this.facing = facingOf(Math.cos(angle), Math.sin(angle));
    // อาชีพยิงไกลเล่นท่าตอนเซิร์ฟเวอร์ยิงจริง ท่าจึงตรงกับกระสุนและไม่ง้างค้างตอนเดิน
    if (ATTACK[this.job].shot || now < this.nextSwing) return;
    this.nextSwing = now + attackIntervalMs(ATTACK[this.job].intervalMs, this.stats?.attackSpeed ?? 0).ms;
    this.avatars.get(this.room!.sessionId)?.swing(angle, now);
  }

  private stopAttack(): void {
    if (!this.sentAim.attacking) return;
    const { angle } = this.sentAim;
    this.room?.send("aim", { angle, attacking: false });
    this.sentAim = { attacking: false, angle, at: performance.now() };
  }

  private aimAngle(): number {
    const at: Vec = this.predictor?.renderPosition(this.accumulator / TICK_MS) ?? this.me ?? { x: 0, y: 0 };
    const camera = { width: this.scale.width, height: this.scale.height, zoom: this.cameras.main.zoom };
    return this.aim.angleFrom({ x: at.x, y: at.y - CHEST }, at, camera, this.map);
  }

  /** EXP และทองลอยตรงจุดที่มอนสเตอร์ตาย */
  showGain(loot: LootEvent): void {
    gainText(loot).forEach(({ text, style }, line) => {
      if (loot.at) this.floating.show(text, style, { x: loot.at.x, y: loot.at.y + line * 10 }, performance.now(), this.textResolution());
    });
  }

  showHeal({ amount }: HealEvent): void {
    const avatar = this.avatars.get(this.room?.sessionId ?? "");
    if (avatar) this.floating.show(`+${formatNumber(amount)}`, "heal", { x: avatar.x + 16, y: avatar.y - 12 }, performance.now(), this.textResolution());
  }

  /** แสดงผลที่เซิร์ฟเวอร์ตัดสินแล้ว */
  private play(event: FxEvent, now: number): void {
    const mine = this.room!.sessionId;
    const say = (message: string, style: Parameters<FloatingText["show"]>[1], at: Vec) => this.floating.show(message, style, at, now, this.textResolution());
    switch (event.t) {
      case "swing": {
        const { id, angle, skill } = event;
        const avatar = this.avatars.get(id);
        if (id === mine && skill) this.skills.confirmed(skill, now);
        if (!avatar) return;
        const job = jobOf(this.room!.state.players.get(id)?.job ?? null);
        if (job !== "sword") {
          if (skill !== 2) avatar.swing(angle, now);
          return;
        }
        // ท่าฟันธรรมดาของตัวเองเล่นไปแล้วตอนกด
        if (skill === 3 || (id === mine && !skill)) return;
        if (skill !== 2) avatar.swing(angle, now);
        if (skill === 1) this.effects.cleave(avatar, angle);
        return;
      }
      case "hit": {
        const { from, to, kind, amount } = event;
        const creature = this.creatures.get(to);
        const target = creature ?? this.avatars.get(to);
        if (kind !== "dodge") creature?.flash(now);
        if (!target || (from !== mine && to !== mine)) return;
        if (kind === "dodge") return say("หลบ!", "dodge", target.head);
        say(formatNumber(amount), to === mine ? "hurt" : kind === "crit" ? "crit" : "deal", target.head);
        if (to === mine && !this.calm) this.cameras.main.shake(110, 0.0025);
        return;
      }
      case "shot": return this.shots.add(event, now);
      case "shotEnd": return this.shots.end(event);
      case "area": return this.effects.area(event);
      case "level": {
        const avatar = this.avatars.get(event.id);
        if (avatar) say(`เลเวล ${event.level}!`, "level", { x: avatar.x, y: avatar.y - 32 });
        return;
      }
      case "awaken": {
        const avatar = this.avatars.get(event.id);
        if (!avatar) return;
        this.effects.awaken(avatar, auraOf(event.awakens) ?? 0xffffff);
        return say(`ตื่นพลัง ★${event.awakens}!`, "level", { x: avatar.x, y: avatar.y - 32 });
      }
      case "die": {
        const creature = this.creatures.get(event.id);
        if (!creature) return;
        creature.die(now);
        this.creatures.delete(event.id);
        this.corpses.push(creature);
        this.dead.add(event.id);
      }
    }
  }

  private textResolution(): number {
    return this.cameras.main.zoom * window.devicePixelRatio;
  }

  private removeAvatar(id: string): void {
    this.avatars.get(id)?.destroy();
    this.avatars.delete(id);
  }
}
