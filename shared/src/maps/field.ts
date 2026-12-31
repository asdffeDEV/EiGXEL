import { TILE } from "../constants.ts";
import { type MapObject, type ObjectType, buildMap, torchLights } from "./types.ts";

const WIDTH = 96, HEIGHT = 64;
const grid = Array.from({ length: HEIGHT }, () => Array<string>(WIDTH).fill("."));
const paint = (tile: string, ...areas: [x: number, y: number, w: number, h: number][]) => {
  for (const [x, y, w, h] of areas) for (let ty = y; ty < y + h; ty++) grid[ty]!.fill(tile, x, x + w);
};
// ป่ารอบทุ่ง และแนวป่าคั่นระหว่างเขตสไลม์ หมาป่า และก็อบลิน
paint("F", [0, 0, WIDTH, 9], [0, 0, 3, HEIGHT], [WIDTH - 3, 0, 3, HEIGHT], [0, HEIGHT - 3, WIDTH, 3]);
paint("F", [3, 25, 12, 3], [24, 26, 14, 2], [56, 25, 15, 3], [82, 26, 11, 2], [3, 43, 18, 3], [32, 44, 14, 2], [72, 44, 14, 3]);
paint(".", [45, 7, 6, 2]);
// ถนนจากประตูเมืองลงไปถึงค่ายก็อบลิน
paint(",", [47, 9, 2, 22], [47, 29, 14, 2], [59, 29, 2, 20], [50, 48, 20, 9]);
paint("~", [74, 12, 10, 9], [72, 14, 14, 5], [18, 49, 6, 9], [15, 51, 12, 5]);

const place = (type: ObjectType, ...at: [x: number, y: number][]): MapObject[] => at.map(([x, y]) => ({ type, x, y }));
const hash = (x: number, y: number) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;

const landmarks = [
  ...place("gate", [45, 8]),
  ...place("torch", [44, 10], [51, 10], [46, 16], [49, 21], [46, 27], [54, 28], [61, 33], [58, 38], [61, 43]),
  // ค่ายก็อบลิน
  ...place("torch", [50, 48], [69, 48], [50, 56], [69, 56], [60, 52]),
  ...place("barrel", [52, 49], [53, 49], [52, 50], [67, 55], [68, 55], [66, 49], [55, 56]),
  // สุสานร้างในเขตหมาป่า
  ...place("grave", [30, 33], [32, 33], [34, 33], [36, 33], [30, 36], [33, 36], [36, 36], [31, 39], [35, 39]),
  ...place("torch", [38, 35]),
];
const taken = new Set(landmarks.map(({ x, y }) => `${x},${y}`));

/** ต้นสนเดี่ยวกลางทุ่ง ต้องมีที่ว่างรอบตัวเพื่อไม่ให้กลายเป็นกำแพง */
const lonePines: MapObject[] = [];
for (let y = 10; y < HEIGHT - 4; y++) {
  for (let x = 4; x < WIDTH - 4; x++) {
    if (hash(x, y) % 16 !== 0 || Math.hypot(x - 48, y - 9.5) < 8) continue;
    const around = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy] as const));
    if (around.some(([ax, ay]) => grid[ay]![ax] !== "." || taken.has(`${ax},${ay}`))) continue;
    lonePines.push({ type: "pine", x, y });
    taken.add(`${x},${y}`);
  }
}
const forest = grid.flatMap((row, y) => row.flatMap((tile, x) => (tile === "F" && (x + y * 2) % 3 === 0 && !(y < 9 && x > 43 && x < 52) ? place("pine", [x, y]) : [])));

const objects = [...landmarks, ...lonePines, ...forest];

export const FIELD = buildMap({
  id: "field",
  name: "ทุ่งรอบเมือง",
  theme: "mistkeep",
  rows: grid.map((row) => row.join("")),
  objects,
  lights: torchLights(objects),
  gates: [{ x: 48 * TILE, y: 9.5 * TILE, text: "กด E กลับเข้าเมืองปราสาทหมอก", to: { zone: "town", x: 8 * TILE, y: 13 * TILE } }],
  spawn: { x: 48 * TILE, y: 11 * TILE },
  safe: { x: 48 * TILE, y: 9.5 * TILE, radius: 96 },
  spawns: [
    { kind: "slime", level: [1, 1], count: 4, x: 30, y: 12, w: 10, h: 10 },
    { kind: "slime", level: [1, 2], count: 4, x: 56, y: 12, w: 12, h: 10 },
    { kind: "slime", level: [2, 3], count: 4, x: 8, y: 12, w: 18, h: 10 },
    { kind: "wolf", level: [3, 4], count: 4, x: 28, y: 31, w: 16, h: 10 },
    { kind: "wolf", level: [4, 5], count: 4, x: 65, y: 31, w: 20, h: 10 },
    { kind: "wolf", level: [5, 6], count: 4, x: 6, y: 31, w: 16, h: 10 },
    { kind: "goblin", level: [6, 7], count: 5, x: 50, y: 48, w: 20, h: 9 },
    { kind: "goblin", level: [7, 8], count: 5, x: 74, y: 49, w: 16, h: 10 },
  ],
});
