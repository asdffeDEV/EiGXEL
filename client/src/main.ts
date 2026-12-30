import { ColyseusSDK } from "@colyseus/sdk";
import { Keyboard } from "./game/keyboard.ts";
import { startGame } from "./game/startGame.ts";
import { api, waitForServer } from "./net/api.ts";
import { Connection, type GameRoom } from "./net/connection.ts";
import "./style.css";
import { showAuthScreen } from "./ui/authScreen.ts";
import { Overlay, WAKING } from "./ui/overlay.ts";

const ui = document.querySelector<HTMLElement>("#ui")!;
// ตอน dev หน้าเว็บอยู่คนละพอร์ตกับเซิร์ฟเวอร์เกม
const sdk = new ColyseusSDK(import.meta.env.DEV ? `http://${location.hostname}:2567` : location.origin);

const overlay = new Overlay(ui, () => void connection.start());
const connection = new Connection(
  () => sdk.join("town") as Promise<GameRoom>,
  () => waitForServer(() => overlay.message(WAKING)),
);
connection.onStatus((status, detail) => {
  if (status === "signed_out") location.reload();
  else overlay.status(status, detail);
});

async function main() {
  await waitForServer(() => overlay.message(WAKING));
  const me = await api.me();
  overlay.hide();
  if (!me) await showAuthScreen(ui);

  const keyboard = new Keyboard(window);
  const scene = await startGame(document.querySelector<HTMLElement>("#game")!, keyboard);
  connection.onRoom((room) => scene.useRoom(room));
  connection.onStatus((status) => { scene.online = status === "online"; });
  if (import.meta.env.VITE_E2E) Object.assign(window, { __game: scene });
  await connection.start();
}

main().catch((error: Error) => {
  overlay.message(error.message);
  setTimeout(() => location.reload(), 5000);
});
