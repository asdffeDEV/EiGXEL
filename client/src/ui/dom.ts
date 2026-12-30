/** สร้าง element โดยใส่ข้อความเป็น text เท่านั้น จึงไม่มีทางแทรก HTML จากผู้เล่นได้ */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
