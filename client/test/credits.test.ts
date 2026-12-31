import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";
import type { Credit } from "../src/ui/credits.ts";

const ART = join(import.meta.dirname, "../public/art");
const ALLOWED = /^(CC0 1\.0|OGA-BY 3\.0|CC-BY [34]\.0|CC-BY-SA [34]\.0)$/;
const file = join(ART, "credits.json");
const credits: Credit[] = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
const pngOnDisk = readdirSync(ART, { recursive: true, encoding: "utf8" })
  .filter((name) => name.endsWith(".png")).map((name) => relative(ART, join(ART, name)).replaceAll("\\", "/"));

it("ภาพทุกไฟล์มีเครดิต และเครดิตทุกไฟล์มีภาพจริง", () => {
  expect(pngOnDisk.length).toBeGreaterThan(0);
  expect([...new Set(credits.flatMap((c) => c.files))].sort()).toEqual(pngOnDisk.sort());
});

it("สัญญาอยู่ในเกณฑ์ และมีผู้สร้างกับลิงก์ครบ", () => {
  expect(credits.length).toBeGreaterThan(0);
  for (const credit of credits) {
    expect(credit.license).toMatch(ALLOWED);
    expect(credit.authors.length, credit.pack).toBeGreaterThan(0);
    expect(credit.url).toMatch(/^https:\/\//);
    expect(credit.licenseUrl).toMatch(/^https:\/\//);
  }
});

it("CC-BY-SA อยู่เฉพาะโฟลเดอร์ -sa", () => {
  const shareAlike = credits.filter((c) => c.license.startsWith("CC-BY-SA")).flatMap((c) => c.files);
  expect(shareAlike.filter((name) => !name.includes("-sa/") && name !== "login.png")).toEqual([]);
});

it("ภาพรวมไม่เกิน 3 MB", () => {
  expect(pngOnDisk.reduce((sum, name) => sum + statSync(join(ART, name)).size, 0)).toBeLessThan(3 * 1024 * 1024);
});

it("เครดิตบอกการดัดแปลงตรงกับที่ทำกับภาพจริง", () => {
  const credits = JSON.parse(readFileSync(join(import.meta.dirname, "../public/art/credits.json"), "utf8")) as { files: string[]; changes: string }[];
  const changes = (file: string) => credits.find((c) => c.files.includes(file))!.changes;
  expect(changes("knight/cape-back.png")).toContain("สีเทา");
  expect(changes("knight/cape-front.png")).toContain("สีเทา");
  expect(changes("knight/body.png")).not.toContain("สีเทา");
  expect(changes("mistkeep-sa/torch.png")).not.toContain("ความสด");
  expect(changes("mistkeep-sa/floor.png")).toContain("ความสด");
});
