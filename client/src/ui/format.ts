const UNITS = [[1e9, "B"], [1e6, "M"], [1e3, "K"]] as const;

/** 1200 → 1.2K ปัดลงเสมอ จึงไม่เห็นเกินจริง */
export function formatNumber(n: number): string {
  for (const [size, unit] of UNITS) if (n >= size) return `${Math.floor(n / (size / 10)) / 10}${unit}`;
  return String(Math.floor(n));
}
