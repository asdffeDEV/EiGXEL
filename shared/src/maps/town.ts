import { TILE } from "../constants.ts";
import { type MapObject, type ObjectType, buildMap, torchLights } from "./types.ts";

/** ลานหินทิศตะวันออกของน้ำพุเป็นที่ของพ่อค้า ทิศตะวันตกเป็นแท่นตื่นพลัง */
const rows = [
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFF..............FFFFFFFFF...FFFFF",
  "FFFFF......FFFFFF..............FFFFFFFFF...FFFFF",
  "FFFFF......FFFFFF..........................FFFFF",
  "FF.....,,..................................FFFFF",
  "FF.....,,..................................FFFFF",
  "FF.....,,.....................................FF",
  "FF.....,,.....................................FF",
  "FF.....,,.....................................FF",
  "FF.....,,.....ssssssssssssssssssss......,,,...FF",
  "FF.....,,.....ssssssssssssssssssss......,,,...FF",
  "FF.....,,.....ssssssssssssssssssss......,,,...FF",
  "FF.....,,.....ssssssssssssssssssss......,,,...FF",
  "FF.....,,,,,,,ssssssssssssssssssss,,,,,,,,,...FF",
  "FF.....,,,,,,,ssssssssssssssssssss,,,,,,,,,...FF",
  "FF............ssssssssssssssssssss............FF",
  "FF............ssssssssssssssssssss............FF",
  "FF............ssssssssssssssssssss............FF",
  "FF............ssssssssssssssssssss............FF",
  "FF.....................,,.....................FF",
  "FF.....................,,.....................FF",
  "FF...~~~~~.............,,.....................FF",
  "FF.~~~~~~~~............,,.....................FF",
  "FF.~~~~~~~~............,,.....................FF",
  "FF.~~~~~~~~...,,,,,,,,,,,,,,,,,,,,,,,,,,,,....FF",
  "FF...~~~~~....,,,,,,,,,,,,,,,,,,,,,,,,,,,,....FF",
  "FF............................................FF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
  "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF",
];

const place = (type: ObjectType, ...at: [x: number, y: number][]): MapObject[] => at.map(([x, y]) => ({ type, x, y }));

/** ต้นสนในป่าทึบ วางเว้นช่องให้ดูแน่นแต่ไม่ซ้อนกันเป็นกำแพง */
const forest = rows.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === "F" && (x + y * 2) % 3 === 0 && !(x >= 17 && x <= 30 && y >= 6) ? place("pine", [x, y]) : [])));

const objects = [
  ...forest,
  ...place("castle", [17, 15]),
  ...place("tower", [40, 15]),
  ...place("gate", [5, 10]),
  ...place("house", [33, 14], [27, 30], [35, 30], [15, 30]),
  ...place("fountain", [23, 21]),
  ...place("altar", [18, 18]),
  ...place("anvil", [26, 17]),
  ...place("forge", [27, 16]),
  ...place("grave", [3, 23], [5, 23], [7, 23], [9, 23], [11, 23], [4, 25], [6, 25], [8, 25], [10, 25]),
  ...place("pine", [12, 13], [15, 13], [10, 16], [4, 14], [3, 18], [44, 18], [37, 17], [2, 26], [12, 27], [44, 25], [40, 24], [36, 23], [21, 29], [11, 33], [44, 31]),
  ...place("barrel", [38, 14], [32, 30], [20, 30], [16, 17]),
  ...place("torch", [21, 16], [26, 16], [14, 19], [33, 19], [14, 22], [33, 22], [14, 25], [33, 25], [6, 12], [9, 12], [39, 17], [43, 17], [12, 24], [22, 27], [25, 27], [26, 33], [34, 33], [13, 30]),
];

export const TOWN = buildMap({
  id: "town",
  name: "เมืองปราสาทหมอก",
  theme: "mistkeep",
  rows,
  objects,
  lights: [
    ...torchLights(objects),
    { x: 24 * TILE, y: 12.2 * TILE, kind: "window" },
    { x: 28 * TILE, y: 15.8 * TILE, kind: "torch" },
    ...objects.filter((o) => o.type === "house").map((o) => ({ x: (o.x + 2.5) * TILE, y: (o.y + 0.3) * TILE, kind: "window" as const })),
  ],
  gates: [
    { x: 8 * TILE, y: 11.5 * TILE, text: "กด E ออกไปทุ่งรอบเมือง", to: { zone: "field", x: 48 * TILE, y: 11 * TILE } },
    { x: 41.5 * TILE, y: 16.5 * TILE, text: "หอคอยยังถูกผนึก" },
  ],
  shop: { x: 31 * TILE, y: 21.5 * TILE, text: "กด E ซื้อขายกับพ่อค้า" },
  altar: { x: 18.5 * TILE, y: 18.5 * TILE, text: "กด E ที่แท่นตื่นพลัง" },
  anvil: { x: 27 * TILE, y: 17.5 * TILE, text: "กด E ตีบวกที่ทั่ง" },
  spawn: { x: 24 * TILE, y: 23.5 * TILE },
});
