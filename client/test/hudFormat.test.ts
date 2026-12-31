import { expect, it } from "vitest";
import { formatNumber } from "../src/ui/format.ts";

it("ย่อตัวเลขโดยไม่ปัดขึ้นเกินจริง", () => {
  const cases: [number, string][] = [[0, "0"], [950, "950"], [999, "999"], [1000, "1K"], [1200, "1.2K"], [1999, "1.9K"], [999_999, "999.9K"], [3_400_000, "3.4M"], [7_050_000_000, "7B"]];
  for (const [n, text] of cases) expect(formatNumber(n)).toBe(text);
});
