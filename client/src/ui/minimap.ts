import { type GameMap, TILE, type Vec } from "@mmo/shared";
import type { ZoneView } from "../net/connection.ts";
import { el } from "./dom.ts";
import { loadFlag, saveFlag } from "./flags.ts";
import { MARKERS, Newcomers, legendOf, terrain } from "./minimapData.ts";

const KEY = "minimap";
/** พิกเซลต่อช่องของภาพ จอแสดงย่อลงด้วย CSS จึงคมบนจอความละเอียดสูง */
const SCALE = 6;
const OUTLINE = "#0b0a0e";

/** แผนที่ย่อทั้งพื้นที่ */
export class Minimap {
  private readonly canvas = el("canvas", { ariaLabel: "แผนที่ย่อ", role: "img" });
  private readonly legend = el("p");
  private readonly node = el("section", { className: "minimap", hidden: !loadFlag(KEY, true) }, this.canvas, this.legend);
  private readonly newcomers = new Newcomers();
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private ground: HTMLCanvasElement | undefined;
  private map: GameMap | undefined;

  constructor(root: HTMLElement) { root.append(this.node); }

  toggle(): void {
    this.node.hidden = !this.node.hidden;
    saveFlag(KEY, !this.node.hidden);
  }

  setMap(map: GameMap): void {
    this.newcomers.reset();
    if (this.map === map) return;
    this.map = map;
    const [width, height] = [map.width * SCALE, map.height * SCALE];
    this.ground = el("canvas", { width, height });
    const paint = this.ground.getContext("2d")!;
    terrain(map).forEach((color, i) => {
      paint.fillStyle = color;
      paint.fillRect((i % map.width) * SCALE, Math.floor(i / map.width) * SCALE, SCALE, SCALE);
    });
    for (const gate of map.gates) {
      paint.fillStyle = gate.to ? "#ffd257" : "#7a6a4a";
      paint.strokeStyle = OUTLINE;
      paint.lineWidth = 3;
      const at = [(gate.x / TILE) * SCALE - 11, (gate.y / TILE) * SCALE - 9, 22, 18] as const;
      paint.fillRect(...at);
      paint.strokeRect(...at);
    }
    for (const [spot, color] of [[map.shop, "#f29ad0"], [map.altar, "#b88cff"], [map.anvil, "#ff9e6b"]] as const) {
      if (!spot) continue;
      const [x, y] = place(spot);
      paint.fillStyle = color;
      paint.strokeStyle = OUTLINE;
      paint.lineWidth = 3;
      paint.beginPath();
      for (const [dx, dy] of [[0, -14], [13, 0], [0, 14], [-13, 0]]) paint.lineTo(x + dx!, y + dy!);
      paint.closePath();
      paint.fill();
      paint.stroke();
    }
    Object.assign(this.canvas, { width, height });
    this.legend.replaceChildren(...legendOf(map).map(({ kind, text }) => el("span", { className: kind }, text)), ...(map.shop ? [el("span", { className: "shopkeeper" }, "พ่อค้า")] : []), ...(map.altar ? [el("span", { className: "altar" }, "แท่นตื่นพลัง")] : []), ...(map.anvil ? [el("span", { className: "anvil" }, "ทั่งตีบวก")] : []));
  }

  draw({ players, monsters }: ZoneView, myId: string, now: number): void {
    this.newcomers.update(monsters.keys(), now);
    if (this.node.hidden || !this.ground) return;
    const paint = this.canvas.getContext("2d")!;
    paint.drawImage(this.ground, 0, 0);
    paint.strokeStyle = OUTLINE;
    paint.lineWidth = 2.5;
    for (const [id, monster] of monsters) {
      const [x, y] = place(monster);
      const { shape, color } = MARKERS[monster.kind];
      paint.fillStyle = color;
      if (this.newcomers.isNew(id, now)) this.ring(paint, x, y, now);
      paint.beginPath();
      if (shape === "circle") paint.arc(x, y, 7, 0, Math.PI * 2);
      else for (const [dx, dy] of shape === "diamond" ? [[0, -10], [9, 0], [0, 10], [-9, 0]] : [[0, -10], [10, 8], [-10, 8]]) paint.lineTo(x + dx!, y + dy!);
      paint.closePath();
      paint.fill();
      paint.stroke();
    }
    for (const [id, player] of players) if (id !== myId) dot(paint, player, 8, "#6fc0ff");
    const me = players.get(myId);
    if (me) dot(paint, me, 11, "#ffffff");
  }

  /** วงรอบตัวที่เพิ่งเกิด */
  private ring(paint: CanvasRenderingContext2D, x: number, y: number, now: number): void {
    if (!this.calm && Math.floor(now / 250) % 2 === 1) return;
    paint.save();
    paint.strokeStyle = "#ffffff";
    paint.lineWidth = 4;
    paint.beginPath();
    paint.arc(x, y, 17, 0, Math.PI * 2);
    paint.stroke();
    paint.restore();
  }
}

const place = ({ x, y }: Vec) => [(x / TILE) * SCALE, (y / TILE) * SCALE] as const;

function dot(paint: CanvasRenderingContext2D, at: Vec, radius: number, color: string): void {
  paint.fillStyle = color;
  paint.beginPath();
  paint.arc(...place(at), radius, 0, Math.PI * 2);
  paint.fill();
  paint.stroke();
}
