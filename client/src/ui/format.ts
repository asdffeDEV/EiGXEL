const UNITS = [[1e9, "B"], [1e6, "M"], [1e3, "K"]] as const;

/** 1200 → 1.2K ปัดลงเสมอ จึงไม่เห็นเกินจริง */
export function formatNumber(n: number): string {
  for (const [size, unit] of UNITS) if (n >= size) return `${Math.floor(n / (size / 10)) / 10}${unit}`;
  return String(Math.floor(n));
}

/** ชื่อพร้อมจำนวนครั้งที่ตื่นพลัง */
export const starred = (name: string, awakens: number): string => (awakens > 0 ? `★${awakens} ${name}` : name);

/** ค่าพลังที่อาจมีทศนิยมจากการตีบวก ต้องเห็นว่าเพิ่มจริงทุกขั้น */
export function amount(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded < 1000 && !Number.isInteger(rounded) ? rounded.toFixed(1) : formatNumber(rounded);
}
