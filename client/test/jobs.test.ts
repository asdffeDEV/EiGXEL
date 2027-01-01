import { JOBS, type Job, type MoveInput, buildMap } from "@mmo/shared";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { Fighter } from "../../server/src/combat/Fighter.ts";
import { JOB_ART, attackFrame, sheetsOf } from "../src/game/jobArt.ts";
import { Predictor } from "../src/game/prediction.ts";

const ART = join(import.meta.dirname, "../public/art");
/** กว้างและสูงของ PNG อ่านจากหัวไฟล์ */
const sizeOf = (url: string) => { const data = readFileSync(join(ART, "..", url)); return [data.readUInt32BE(16), data.readUInt32BE(20)] as const; };

it("เดินล่วงหน้าตรงกับเซิร์ฟเวอร์ทุกอาชีพ เมื่อใช้สกิลเคลื่อนที่ชิดกำแพงทุกมุม", () => {
  const map = buildMap({
    id: "field", name: "ลานทดสอบ", theme: "x", rows: Array.from({ length: 20 }, (_, y) => (y === 9 ? "....FF......F......." : "........F...........")),
    objects: [], lights: [], gates: [], spawn: { x: 90, y: 90 },
  });
  for (const job of JOBS) {
    for (let k = 0; k < 16; k++) {
      const at = { x: 100, y: 130 };
      const predictor = new Predictor(map, at);
      predictor.job = job;
      const fighter = new Fighter({ id: "a", accountId: "1", ...at, level: 10, xp: 0, hp: null, mana: null, job });
      for (let i = 0; i < 8; i++) {
        const input: MoveInput | null = i < 4 && (job !== "mage" || i === 0) ? predictor.tick(0, 0, (k * Math.PI) / 8) : predictor.tick(1, -1);
        fighter.step(map, input!, 1000 + i * 50);
      }
      expect(predictor.renderPosition(1), `${job} มุม ${k}`).toEqual({ x: fighter.x, y: fighter.y });
    }
  }
});

it.each(JOBS)("แผ่นภาพของ %s มีจริงและพอดีกับช่อง", (job: Job) => {
  for (const { url, size, columns } of sheetsOf(job)) {
    expect(existsSync(join(ART, "..", url)), url).toBe(true);
    const [width, height] = sizeOf(url);
    expect([width / size, height % size], url).toEqual([columns, 0]);
  }
});

it.each(JOBS)("ภาพโจมตีของ %s อยู่ในแถวของทิศนั้นตลอดท่า", (job: Job) => {
  const { columns, attack } = JOB_ART[job];
  for (const [i, facing] of ["up", "left", "down", "right"].entries()) {
    for (const progress of [0, 0.5, 0.999]) {
      const frame = attackFrame(job, facing, progress);
      expect(Math.floor(frame / columns)).toBe(8 + i);
      expect(frame % columns).toBeLessThanOrEqual(attack.last);
    }
  }
});
