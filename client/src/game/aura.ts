const TIERS: readonly [awakens: number, color: number][] = [[10, 0xffbe50], [5, 0xbe78ff], [3, 0x6edc96], [1, 0x78aaff]];

/** สีออร่าตามจำนวนครั้งที่ตื่นพลัง ยังไม่ตื่นไม่มี */
export const auraOf = (awakens: number): number | undefined => TIERS.find(([from]) => awakens >= from)?.[1];
