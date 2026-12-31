/** สีผ้าคลุม */
export const CAPES = [0x9c2b2b, 0x3d4f8a, 0x3f7a4c, 0x9a6f35, 0x6d3f8c, 0x55545e] as const;
export const HELMETS = 4;

/** รูปลักษณ์มาจากชื่อ ทุกเครื่องจึงเห็นคนเดียวกันเหมือนกันโดยไม่ต้องเก็บข้อมูลเพิ่ม */
export function appearanceOf(name: string): { helmet: number; cape: number } {
  let hash = 0x811c9dc5; // FNV-1a
  for (const char of name) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  const look = ((hash ^ (hash >>> 15)) >>> 0) % (HELMETS * CAPES.length);
  return { helmet: look % HELMETS, cape: Math.floor(look / HELMETS) };
}
