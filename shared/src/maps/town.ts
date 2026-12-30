import { TILE } from "../constants.ts";
import type { GameMap } from "../movement.ts";

/**
 * T ต้นไม้  # รั้ว  ~ น้ำ  R หลังคา  W ผนัง  D ประตูบ้าน  O น้ำพุ  (เดินผ่านไม่ได้)
 * . หญ้า  , ทางเดิน  s ลานหิน  f ดอกไม้  (เดินได้)
 * ลานหินรอบน้ำพุเว้นไว้ให้ร้านค้าและแท่นตื่นพลังในช่วงหลัง
 */
const ART = [
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
  "T..................,,..................T",
  "T.T................,,................T.T",
  "T..........RRRRR.T.,,....RRRRR.........T",
  "T...RRRRR..RRRRR...,,.f..RRRRR..RRRRR..T",
  "T...RRRRR..WWDWW...,,....WWDWW..RRRRR..T",
  "T...WWDWW....,.....,,......,....WWDWW..T",
  "T.....,......,.....,,..T...,......,....T",
  "T..f..,......,.....,,......,......,....T",
  "T.....,..T...,.....,,......,...T..,....T",
  "T.T...,......,ssssssssssss.,......,f...T",
  "T.....,...f..,ssssssssssss.,......,..T.T",
  "T..f..,......,ssssssssssss.,.f....,....T",
  "T.....,......,ssssssssssss.,......,....T",
  "T,,,,,,,,,,,,,sssssOOsssss,,,,,,,,,,,,,T",
  "T,,,,,,,,,,,,,sssssOOsssss,,,,,,,,,,,,,T",
  "T.............ssssssssssss.....,.......T",
  "T.............ssssssssssss....f,.......T",
  "T.T....f......ssssssssssss.....,.....T.T",
  "T.............ssssssssssss.....,.......T",
  "T....~~~~~~........,,......####,####...T",
  "T...~~~~~~~~f......,,......#fffffff#...T",
  "T...~~~~~~~~.....f.,,..T...#fffffff#...T",
  "T...~~~~~~~~..T....,,......#fffffff#...T",
  "T...~~~~~~~~.......,,......#fffffff#...T",
  "T...~~~~~~~~.......,,.f....#fffffff#...T",
  "T....~~~~~......T..,,...T..#########...T",
  "T.T..........T.....,,................T.T",
  "T..................,,..................T",
  "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
];

const SOLID = new Set("T#~RWDO");
const tiles = ART.flatMap((row) => [...row]);

export const TOWN: GameMap = {
  id: "town",
  name: "เมือง",
  width: ART[0]!.length,
  height: ART.length,
  tiles,
  solid: tiles.map((tile) => SOLID.has(tile)),
  spawn: { x: 20 * TILE, y: 17.5 * TILE },
};
