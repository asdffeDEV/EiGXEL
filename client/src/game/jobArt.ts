import { type Job } from "@mmo/shared";
import { HELMETS } from "./appearance.ts";
import { rowOf } from "./walkCycle.ts";

export const SIDES = ["front", "back"] as const;
export type Side = (typeof SIDES)[number];

interface JobArt {
  /** จำนวนช่องต่อแถวของแผ่นตัว */
  columns: number;
  /** ภาพที่ใช้ของท่าโจมตี ท่ายิงเริ่มตอนง้างสุดแล้ว เพราะกระสุนออกทันที */
  attack: { first: number; last: number; ms: number };
  /** ช่องภาพของอาวุธกว้างกว่าตัวได้ ตัวอยู่กลางช่องเสมอ */
  weapon: Record<"walk" | "attack", { size: number; columns: number; url: (side: Side) => string }>;
  /** แผ่นท่าเดินของอาวุธมีแถวล้มต่อท้าย */
  weaponFalls: boolean;
}

export const JOB_ART: Record<Job, JobArt> = {
  sword: {
    columns: 9, attack: { first: 0, last: 5, ms: 300 }, weaponFalls: true,
    weapon: {
      walk: { size: 64, columns: 9, url: (side) => `/art/knight/sword-walk-${side}.png` },
      attack: { size: 192, columns: 6, url: (side) => `/art/knight/sword-slash-${side}.png` },
    },
  },
  archer: {
    columns: 13, attack: { first: 7, last: 12, ms: 350 }, weaponFalls: false,
    weapon: {
      walk: { size: 128, columns: 8, url: (side) => `/art/archer/weapon-walk-${side}.png` },
      attack: { size: 64, columns: 13, url: (side) => `/art/archer/weapon-attack-${side}.png` },
    },
  },
  mage: {
    columns: 13, attack: { first: 2, last: 7, ms: 350 }, weaponFalls: false,
    weapon: {
      walk: { size: 64, columns: 9, url: (side) => `/art/mage/weapon-walk-${side}.png` },
      attack: { size: 192, columns: 8, url: (side) => `/art/mage/weapon-attack-${side}.png` },
    },
  },
};

/** ชั้นภาพของตัวจากหลังไปหน้า dyed = ย้อมสีผ้าคลุมของผู้เล่น */
export function layersOf(job: Job, helmet: number): { url: string; dyed: boolean }[] {
  if (job === "sword") {
    return ["cape-back", "body", "cape-front", `helmet-${helmet}`].map((name) => ({ url: `/art/knight/${name}.png`, dyed: name.startsWith("cape") }));
  }
  const names = ["cloak-back", "body", "cloak-front", ...(job === "archer" ? ["quiver"] : [])];
  return names.map((name) => ({ url: `/art/${job}/${name}.png`, dyed: name.startsWith("cloak") }));
}

export const bodyOf = (job: Job): string => layersOf(job, 0)[1]!.url;

/** ทุกแผ่นที่ต้องโหลดของอาชีพนี้ */
export function sheetsOf(job: Job): { url: string; size: number; columns: number }[] {
  const { columns, weapon } = JOB_ART[job];
  const bodies = new Set(Array.from({ length: HELMETS }, (_, helmet) => layersOf(job, helmet)).flat().map(({ url }) => url));
  return [
    ...[...bodies].map((url) => ({ url, size: 64, columns })),
    ...Object.values(weapon).flatMap(({ size, columns, url }) => SIDES.map((side) => ({ url: url(side), size, columns }))),
  ];
}

/** แถว 8-11 โจมตี progress 0-1 */
export function attackFrame(job: Job, facing: string, progress: number): number {
  const { columns, attack: { first, last } } = JOB_ART[job];
  return (8 + rowOf(facing)) * columns + Math.min(last, first + Math.floor(progress * (last - first + 1)));
}
