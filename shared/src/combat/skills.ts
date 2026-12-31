const rad = (degrees: number) => (degrees * Math.PI) / 180;

export const BASIC_ATTACK = { intervalMs: 500, arc: rad(120), range: 26, multiplier: 1 };
export const CLEAVE = { arc: rad(220), range: 36, multiplier: 1.6 };
/** พุ่งก้าวละ step หน่วย เป็นจำนวน ticks ก้าว */
export const DASH = { ticks: 4, step: 16, multiplier: 1.2, reach: 12 };
export const GUARD = { ms: 4000, reduction: 0.5 };

export const SKILLS = [
  { id: "cleave", name: "ฟันกว้าง", level: 1, mana: 10, cooldownMs: 4000 },
  { id: "dash", name: "พุ่งชน", level: 3, mana: 15, cooldownMs: 7000 },
  { id: "guard", name: "ตั้งรับ", level: 6, mana: 20, cooldownMs: 12000 },
] as const;
/** กดก่อนพร้อมได้ไม่เกินเท่านี้ แล้วใช้ให้เองเมื่อพร้อม */
export const SKILL_BUFFER_MS = 250;
