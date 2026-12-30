import { CHAT_MAX } from "@mmo/shared";

export type Command = { name: string; args: string[] };

export function cleanChat(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // ตัดอักขระควบคุมและตัวกลับทิศข้อความที่ใช้ปลอมข้อความได้
  const text = raw.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ").trim();
  return text.length === 0 || text.length > CHAT_MAX ? null : text;
}

export function parseCommand(text: string): Command | null {
  if (!text.startsWith("/")) return null;
  const [name, ...args] = text.slice(1).trim().split(/\s+/);
  return { name: name!.toLowerCase(), args };
}
