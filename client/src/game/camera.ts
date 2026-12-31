import { type GameMap, TILE } from "@mmo/shared";

/** ภาพ 32 พิกเซลวาดลงช่อง 16 หน่วย ซูมเลขคู่จึงทำให้พิกเซลคมเสมอ */
export function cameraZoom(width: number, height: number, map: Pick<GameMap, "width" | "height">): number {
  const cover = Math.max(width / (map.width * TILE), height / (map.height * TILE));
  return Math.max(4, Math.ceil(cover / 2) * 2);
}

/**
 * พื้นที่โลกที่จอเห็น เผื่อขอบด้านละหนึ่งช่อง
 * ต้องหนีบขอบแผนที่เอง เพราะ Phaser หนีบกล้องตอนวาด ซึ่งช้ากว่าตอนที่เราคำนวณแสง
 */
export function viewArea(
  center: { x: number; y: number }, camera: { width: number; height: number; zoom: number }, map: Pick<GameMap, "width" | "height">,
): { left: number; top: number; width: number; height: number } {
  const axis = (at: number, size: number, limit: number) => Math.max(0, Math.min(at - size / 2, limit - size)) - TILE;
  const [w, h] = [camera.width / camera.zoom, camera.height / camera.zoom];
  return { left: axis(center.x, w, map.width * TILE), top: axis(center.y, h, map.height * TILE), width: w + TILE * 2, height: h + TILE * 2 };
}
