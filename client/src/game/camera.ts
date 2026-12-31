import { type GameMap, TILE, type Vec } from "@mmo/shared";

/** ภาพ 32 พิกเซลวาดลงช่อง 16 หน่วย ซูมเลขคู่จึงทำให้พิกเซลคมเสมอ */
export function cameraZoom(width: number, height: number, map: Pick<GameMap, "width" | "height">): number {
  const cover = Math.max(width / (map.width * TILE), height / (map.height * TILE));
  return Math.max(4, Math.ceil(cover / 2) * 2);
}

export interface CameraView { width: number; height: number; zoom: number }

/** ขอบซ้าย/บนที่จอเห็น กล้องไม่เลยขอบแผนที่ */
const edge = (at: number, size: number, limit: number) => Math.max(0, Math.min(at - size / 2, limit - size));

/** จุดบนจอเป็นจุดในโลก เมื่อกล้องมองที่ center */
export function screenToWorld(point: Vec, center: Vec, { width, height, zoom }: CameraView, map: Pick<GameMap, "width" | "height">): Vec {
  return {
    x: edge(center.x, width / zoom, map.width * TILE) + point.x / zoom,
    y: edge(center.y, height / zoom, map.height * TILE) + point.y / zoom,
  };
}

/**
 * พื้นที่โลกที่จอเห็น เผื่อขอบด้านละหนึ่งช่อง
 * ต้องหนีบขอบแผนที่เอง เพราะ Phaser หนีบกล้องตอนวาด ซึ่งช้ากว่าตอนที่เราคำนวณแสง
 */
export function viewArea(
  center: { x: number; y: number }, camera: CameraView, map: Pick<GameMap, "width" | "height">,
): { left: number; top: number; width: number; height: number } {
  const [w, h] = [camera.width / camera.zoom, camera.height / camera.zoom];
  return { left: edge(center.x, w, map.width * TILE) - TILE, top: edge(center.y, h, map.height * TILE) - TILE, width: w + TILE * 2, height: h + TILE * 2 };
}
