import type { Job } from "@mmo/shared";
import { CAPES, appearanceOf } from "../game/appearance.ts";
import { JOB_ART, layersOf } from "../game/jobArt.ts";
import { el } from "./dom.ts";

const [WIDTH, HEIGHT, CELL] = [80, 64, 64];
/** แถวยืนหันลงของแผ่นตัว และแถวเดียวกันของแผ่นอาวุธท่าเดิน */
const [STAND_ROW, WEAPON_ROW] = [6, 2];

const load = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`โหลด ${url} ไม่สำเร็จ`));
  image.src = url;
});

/** ภาพตัวละครของผู้เล่นคนนี้ในอาชีพที่ขอ สีผ้าคลุมตรงกับในเกม */
export function portrait(job: Job, name: string): HTMLCanvasElement {
  const canvas = el("canvas", { width: WIDTH, height: HEIGHT, className: "portrait" });
  const { helmet, cape } = appearanceOf(name);
  const weapon = JOB_ART[job].weapon.walk;
  const held = (side: "front" | "back") => ({ url: weapon.url(side), dyed: false, size: weapon.size, row: WEAPON_ROW });
  const layers = [held("back"), ...layersOf(job, helmet).map((layer) => ({ ...layer, size: CELL, row: STAND_ROW })), held("front")];
  void Promise.all(layers.map(({ url }) => load(url))).then((images) => {
    const target = canvas.getContext("2d")!;
    layers.forEach(({ dyed, size, row }, i) => {
      const cell = el("canvas", { width: size, height: size });
      const paint = cell.getContext("2d")!;
      const draw = () => paint.drawImage(images[i]!, 0, row * size, size, size, 0, 0, size, size);
      draw();
      if (dyed) {
        paint.globalCompositeOperation = "multiply";
        paint.fillStyle = `#${CAPES[cape]!.toString(16).padStart(6, "0")}`;
        paint.fillRect(0, 0, size, size);
        paint.globalCompositeOperation = "destination-in";
        draw();
      }
      target.drawImage(cell, (WIDTH - size) / 2, (HEIGHT - size) / 2);
    });
  }).catch(() => {}); // ไม่มีภาพก็ยังเลือกอาชีพได้
  return canvas;
}
