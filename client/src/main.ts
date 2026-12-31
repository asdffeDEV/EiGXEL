import { ColyseusSDK } from "@colyseus/sdk";
import { type ChatEvent, GAME_VERSION, type SkillSlot, ZONES, type ZoneId } from "@mmo/shared";
import { Aim } from "./game/aim.ts";
import { AutoAttack } from "./game/autoAttack.ts";
import { Keyboard } from "./game/keyboard.ts";
import { startGame } from "./game/startGame.ts";
import { api, waitForServer } from "./net/api.ts";
import { Connection, type GameRoom, type PlayerView } from "./net/connection.ts";
import "./style.css";
import { showAuthScreen } from "./ui/authScreen.ts";
import { loadBrightness, saveBrightness } from "./ui/brightness.ts";
import { ChatBox } from "./ui/chatBox.ts";
import { loadFlag, saveFlag } from "./ui/flags.ts";
import { GAME_NAME } from "./ui/gameName.ts";
import { Hud } from "./ui/hud.ts";
import { Minimap } from "./ui/minimap.ts";
import { Overlay, WAKING } from "./ui/overlay.ts";
import { openSettings } from "./ui/settings.ts";
import { SkillBar } from "./ui/skillBar.ts";
import { StatsWindow } from "./ui/statsWindow.ts";
import { StatusBar } from "./ui/statusBar.ts";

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
  }, () => stats.toggle());
  const minimap = new Minimap(ui);
  const stats = new StatsWindow(ui);
  const status = new StatusBar(ui);
  const skillBar = new SkillBar(ui, (slot) => scene.useSkill(slot), () => auto.toggle());
  skillBar.setAuto(auto.on);
  let me: PlayerView | undefined;
  setInterval(() => { if (me) skillBar.update(me, (slot) => scene.cooldown(slot)); }, 50);
  setInterval(() => { if (currentRoom?.state?.players) minimap.draw(currentRoom.state, currentRoom.sessionId, performance.now()); }, 200);
  keyboard.onPress((key) => {
    if (key === "KeyE") currentRoom?.send("use", {});
    else if (key === "KeyF") auto.toggle();
    else if (key === "KeyC") stats.toggle();
    else if (key === "KeyM") minimap.toggle();
    else if (key === "Escape") stats.close();
    else scene.useSkill(Number(key.slice(-1)) as SkillSlot);
  });
  connection.onRoom((room) => {
    currentRoom = room;
    hud.setZone(ZONES[room.name as ZoneId].name);
    minimap.setMap(ZONES[room.name as ZoneId]);
    scene.useRoom(room);
    room.onMessage("chat", (event: ChatEvent) => chat.add(event));
    room.onStateChange((state) => {
      hud.setOnline(state.online);
      me = state.players.get(room.sessionId);
      if (!me) return;
      status.update(me);
      stats.update(me);
    });
  });
  connection.onStatus((status) => {
    scene.online = chat.available = status === "online";
    if (status !== "online") chat.close();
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
