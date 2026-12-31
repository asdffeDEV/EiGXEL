import { type GameMap, TILE } from "@mmo/shared";

/** ภาพ 32 พิกเซลวาดลงช่อง 16 หน่วย ซูมเลขคู่จึงทำให้พิกเซลคมเสมอ */
export function cameraZoom(width: number, height: number, map: Pick<GameMap, "width" | "height">): number {
  const cover = Math.max(width / (map.width * TILE), height / (map.height * TILE));
  return Math.max(4, Math.ceil(cover / 2) * 2);
}
