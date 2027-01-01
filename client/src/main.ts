import { ColyseusSDK } from "@colyseus/sdk";
import { type BagAction, type BagEvent, type ChatEvent, GAME_VERSION, type HealEvent, type Points, type LootEvent, POTION, type ShopAction, type SkillSlot, type UpgradeEvent, ZONES, type ZoneId, jobOf } from "@mmo/shared";
import { Aim } from "./game/aim.ts";
import { AutoAttack } from "./game/autoAttack.ts";
import { Keyboard } from "./game/keyboard.ts";
import { startGame } from "./game/startGame.ts";
import { api, waitForServer } from "./net/api.ts";
import { Connection, type GameRoom, type PlayerView } from "./net/connection.ts";
import "./style.css";
import { AwakenWindow } from "./ui/awakenWindow.ts";
import { BagWindow } from "./ui/bagWindow.ts";
import { showAuthScreen } from "./ui/authScreen.ts";
import { loadBrightness, saveBrightness } from "./ui/brightness.ts";
import { ChatBox } from "./ui/chatBox.ts";
import { loadFlag, saveFlag } from "./ui/flags.ts";
import { GAME_NAME } from "./ui/gameName.ts";
import { Hud } from "./ui/hud.ts";
import { JobWindow } from "./ui/jobWindow.ts";
import { Minimap } from "./ui/minimap.ts";
import { Overlay, WAKING } from "./ui/overlay.ts";
import { openSettings } from "./ui/settings.ts";
import { ShopWindow } from "./ui/shopWindow.ts";
import { SkillBar } from "./ui/skillBar.ts";
import { StatsWindow } from "./ui/statsWindow.ts";
import { StatusBar } from "./ui/statusBar.ts";
import { Toasts } from "./ui/toasts.ts";
import { UpgradeWindow } from "./ui/upgradeWindow.ts";

document.title = GAME_NAME;
const ui = document.querySelector<HTMLElement>("#ui")!;
// ตอน dev หน้าเว็บอยู่คนละพอร์ตกับเซิร์ฟเวอร์เกม
const sdk = new ColyseusSDK(import.meta.env.DEV ? `http://${location.hostname}:2567` : location.origin);

const tab = crypto.getRandomValues(new Uint32Array(2)).join("-");

const overlay = new Overlay(ui, () => void connection.start());
const connection = new Connection(
  async (auto) => sdk.join(await api.enter(), { v: GAME_VERSION, tab, auto }) as Promise<GameRoom>,
  () => waitForServer(() => overlay.message(WAKING)),
);
connection.onStatus((status, detail) => {
  if (status === "signed_out") location.reload();
  else overlay.status(status, detail);
});

async function main() {
  await waitForServer(() => overlay.message(WAKING));
  const session = await api.me();
  overlay.hide();
  const { username } = session ?? (await showAuthScreen(ui));

  overlay.message("กำลังโหลดภาพ...");
  const keyboard = new Keyboard(window);
  const canvas = document.querySelector<HTMLElement>("#game")!;
  const aim = new Aim(canvas);
  const auto = new AutoAttack(loadFlag("auto", false), (on) => { saveFlag("auto", on); skillBar.setAuto(on); });
  /** เปิดแชตหรือหน้าต่างอยู่ต้องหยุดทั้งเดินและฟัน */
  const control = (enabled: boolean) => { keyboard.enabled = aim.enabled = auto.enabled = enabled; };
  const scene = await startGame(canvas, keyboard, aim, auto);
  let brightness = loadBrightness();
  scene.setBrightness(brightness);
  let currentRoom: GameRoom | undefined;
  const chat = new ChatBox(ui, (text) => currentRoom?.send("chat", { text }), (typing) => control(!typing));
  const hud = new Hud(ui, async () => {
    chat.available = false;
    control(false);
    await openSettings(ui, username, {
      brightness,
      onBrightness: (value) => { brightness = value; scene.setBrightness(value); saveBrightness(value); },
      onLogout: async () => {
        await api.logout();
        await connection.stop();
        location.reload();
      },
    });
    chat.available = scene.online;
    control(true);
  }, () => toggleStats(), () => toggleBag(), () => {
    if (currentRoom?.name === "town") jobs.open();
    else toasts.say("กลับเมืองเพื่อเลือกอาชีพ");
  });
  const jobs = new JobWindow(ui, username, (job) => currentRoom?.send("job", { job }));
  const awakening = new AwakenWindow(ui, (job) => currentRoom?.send("awaken", { job }), (action) => currentRoom?.send("points", action));
  const anvil = new UpgradeWindow(ui, (action) => currentRoom?.send("upgrade", action));
  const minimap = new Minimap(ui);
  const stats = new StatsWindow(ui);
  const act = (action: BagAction) => currentRoom?.send("item", action);
  const trade = (action: ShopAction) => currentRoom?.send("shop", action);
  // ร้านกับกระเป๋าเปิดคู่กัน ปิดร้านแล้วกระเป๋ายังอยู่ แต่ปิดกระเป๋าแล้วขายไม่ได้จึงปิดร้านด้วย
  const bag = new BagWindow(ui, act, trade, () => shop.close());
  const shop = new ShopWindow(ui, trade, () => { bag.selling = false; });
  const toasts = new Toasts(ui);
  /** จอแคบวางหน้าต่างซ้ายกับขวาพร้อมกันไม่พอ */
  const narrow = () => innerWidth < 1000;
  const toggleStats = () => {
    stats.toggle();
    if (stats.isOpen && narrow()) bag.close();
  };
  const openBag = () => { bag.open(); if (narrow()) stats.close(); };
  const toggleBag = () => { if (bag.isOpen) bag.close(); else openBag(); };
  const toggleShop = () => {
    if (shop.isOpen) return shop.close();
    openBag();
    shop.open();
    bag.selling = true;
  };
  const toggleAltar = () => {
    if (awakening.isOpen) return awakening.close();
    stats.close();
    bag.close();
    awakening.open();
  };
  const toggleAnvil = () => {
    if (anvil.isOpen) return anvil.close();
    stats.close();
    bag.close();
    anvil.open();
  };
  const NO_POINTS: Points = {};
  let owned: BagEvent | undefined;
  let potionReadyAt = 0;
  const status = new StatusBar(ui);
  const skillBar = new SkillBar(ui, (slot) => scene.useSkill(slot), () => auto.toggle(), () => act({ do: "drink" }));
  skillBar.setAuto(auto.on);
  let me: PlayerView | undefined;
  setInterval(() => {
    if (me) skillBar.update(me, (slot) => scene.cooldown(slot));
    if (owned) skillBar.setPotion(owned.potions, Math.max(0, potionReadyAt - performance.now()));
    if (shop.isOpen && !scene.nearShop) shop.close();
    if (awakening.isOpen && !scene.nearAltar) awakening.close();
    if (anvil.isOpen && !scene.nearAnvil) anvil.close();
  }, 50);
  setInterval(() => { if (currentRoom?.state?.players) minimap.draw(currentRoom.state, currentRoom.sessionId, performance.now()); }, 200);
  keyboard.onPress((key) => {
    if (key === "KeyE") { if (scene.nearShop) toggleShop(); else if (scene.nearAltar) toggleAltar(); else if (scene.nearAnvil) toggleAnvil(); else currentRoom?.send("use", {}); }
    else if (key === "KeyF") auto.toggle();
    else if (key === "KeyC") toggleStats();
    else if (key === "KeyI") toggleBag();
    else if (key === "KeyQ") act({ do: "drink" });
    else if (key === "KeyM") minimap.toggle();
    else if (key === "Escape") (jobs.isOpen ? jobs : awakening.isOpen ? awakening : anvil.isOpen ? anvil : shop.isOpen ? shop : bag.isOpen ? bag : stats).close();
    else scene.useSkill(Number(key.slice(-1)) as SkillSlot);
  });
  connection.onRoom((room) => {
    currentRoom = room;
    hud.setZone(ZONES[room.name as ZoneId].name);
    minimap.setMap(ZONES[room.name as ZoneId]);
    scene.useRoom(room);
    room.onMessage("bag", (next: BagEvent) => {
      // ยาลดได้ทางเดียวคือดื่ม
      if (owned && next.potions < owned.potions) potionReadyAt = performance.now() + POTION.cooldownMs;
      owned = next;
      scene.setStats(next.stats, next.points);
      hud.setGold(next.gold);
      bag.update(next);
      shop.update(next);
      anvil.update(next);
      if (me) {
        stats.update(me, next.stats);
        awakening.update(me, next.points);
      }
    });
    room.onMessage("loot", (event: LootEvent) => { toasts.show(event, jobOf(me?.job ?? null)); scene.showGain(event); });
    room.onMessage("upgraded", (event: UpgradeEvent) => anvil.finish(event));
    room.onMessage("heal", (event: HealEvent) => scene.showHeal(event));
    room.onMessage("chat", (event: ChatEvent) => chat.add(event));
    room.onStateChange((state) => {
      hud.setOnline(state.online);
      me = state.players.get(room.sessionId);
      if (!me) return;
      status.update(me);
      stats.update(me, owned?.stats);
      awakening.update(me, owned?.points ?? NO_POINTS);
      shop.setLevel(me.level);
      bag.setJob(jobOf(me.job));
      shop.setJob(jobOf(me.job));
      anvil.setJob(jobOf(me.job));
      hud.setUnchosen(me.job === "");
      jobs.update(me.job === "", room.name === "town");
    });
  });
  connection.onStatus((status) => {
    scene.online = chat.available = status === "online";
    if (status !== "online") chat.close();
    // ขอกระเป๋าหลังตัวรับพร้อมแล้ว รวมถึงหลังต่อเน็ตกลับ
    else currentRoom?.send("sync", {});
  });
  if (import.meta.env.VITE_E2E) Object.assign(window, { __game: scene });
  await connection.start();
  if (import.meta.env.DEV) {
    const crowd = Number(new URLSearchParams(location.search).get("crowd"));
    if (crowd > 0) void import("./dev/crowd.ts").then(({ startCrowd }) => startCrowd(scene, crowd));
  }
}

main().catch((error: Error) => {
  overlay.message(error.message);
  // โหลดหน้าใหม่ตอนเน็ตหลุดจะกลายเป็นหน้า error ของเบราว์เซอร์ จึงรอให้ติดต่อได้ก่อน
  setTimeout(() => void waitForServer(() => {}).then(() => location.reload()), 5000);
});
