import type { Points } from "@mmo/shared";

/** ช่องที่รุ่นนี้ไม่รู้จักเก็บไว้ ค่าที่เสียถูกทิ้ง แต้มนั้นจึงใส่ใหม่ได้ */
export function parsePoints(raw: unknown): Points {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] > 0));
}
