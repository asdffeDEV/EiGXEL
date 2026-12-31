import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "../src/style.css"), "utf8");
const variable = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1]!;
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(variable(a)), luminance(variable(b))].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

it("พื้นกรอบมืด และข้อความทุกสีอ่านออก", () => {
  expect(luminance(variable("panel"))).toBeLessThan(0.02);
  for (const [text, back] of [["ink", "panel"], ["dim", "panel"], ["gold", "panel"], ["bad", "panel"], ["name", "panel"], ["on-gold", "gold"], ["ink", "button"], ["common", "panel"], ["good", "panel"], ["rare", "panel"], ["legendary", "panel"]] as const) {
    expect(contrast(text, back), `${text} บน ${back}`).toBeGreaterThanOrEqual(4.5);
  }
});
