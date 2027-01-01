import { CLOSE } from "@mmo/shared";
import { AuthError, type Accounts, type SessionUser, usernameKey } from "../auth/accounts.ts";
import type { Command } from "./chat.ts";

export interface AdminContext {
  accounts: Accounts;
  actor: SessionUser;
  kick(accountId: string, closeCode: number): void;
  setMuted(accountId: string, until: Date | null): void;
  /** false = ไม่ออนไลน์ */
  reclass(name: string): boolean;
  /** เลเวลหลังได้รับ full = เลเวลเต็มอยู่แล้ว undefined = ไม่ออนไลน์ */
  giveXp(name: string, amount: number): number | "full" | undefined;
}

const HELP = "คำสั่ง: /mute ชื่อ [นาที], /unmute ชื่อ, /ban ชื่อ, /unban ชื่อ, /resetpw ชื่อ, /giveexp ชื่อ จำนวน, /reclass ชื่อ";
const COMMANDS = ["mute", "unmute", "ban", "unban", "resetpw", "giveexp", "reclass"];
/** คำสั่งที่ผู้ดูแลใช้กับตัวเองได้ */
const SELF_COMMANDS = ["giveexp", "reclass"];
const MAX_GIVE_XP = 100_000;
const OFFLINE = "ไม่พบผู้เล่นออนไลน์ชื่อนี้";
const DEFAULT_MUTE_MINUTES = 60;
const MAX_MUTE_MINUTES = 60 * 24 * 365;

/** คืนข้อความตอบกลับที่แสดงเฉพาะผู้ดูแล */
export async function runAdminCommand({ name, args }: Command, ctx: AdminContext): Promise<string> {
  const target = args[0];
  if (!COMMANDS.includes(name) || !target) return HELP;
  if (!SELF_COMMANDS.includes(name) && usernameKey(target) === usernameKey(ctx.actor.username)) return "ใช้คำสั่งนี้กับตัวเองไม่ได้";
  try {
    switch (name) {
      case "mute": {
        const minutes = args[1] === undefined ? DEFAULT_MUTE_MINUTES : Number(args[1]);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MUTE_MINUTES) return HELP;
        const until = new Date(Date.now() + minutes * 60_000);
        ctx.setMuted((await ctx.accounts.setMuted(target, until)).accountId, until);
        return `ปิดแชตของ ${target} ${minutes} นาทีแล้ว`;
      }
      case "unmute":
        ctx.setMuted((await ctx.accounts.setMuted(target, null)).accountId, null);
        return `เปิดแชตให้ ${target} แล้ว`;
      case "ban":
        ctx.kick((await ctx.accounts.setBanned(target, true)).accountId, CLOSE.BANNED);
        return `ระงับบัญชี ${target} แล้ว`;
      case "unban":
        await ctx.accounts.setBanned(target, false);
        return `ยกเลิกการระงับ ${target} แล้ว`;
      case "giveexp": {
        const amount = /^\d+$/.test(args[1] ?? "") ? Number(args[1]) : 0;
        if (amount < 1 || amount > MAX_GIVE_XP) return HELP;
        const level = ctx.giveXp(target, amount);
        if (level === undefined) return OFFLINE;
        return level === "full" ? `${target} เลเวลเต็มแล้ว` : `ให้ EXP ${amount} กับ ${target} แล้ว ตอนนี้เลเวล ${level}`;
      }
      case "reclass":
        return ctx.reclass(target) ? `${target} เลือกอาชีพใหม่ได้แล้ว` : OFFLINE;
      default: {
        const { accountId, password } = await ctx.accounts.resetPassword(target);
        ctx.kick(accountId, CLOSE.REPLACED);
        return `รหัสผ่านชั่วคราวของ ${target}: ${password}`;
      }
    }
  } catch (error) {
    if (error instanceof AuthError) return error.message;
    console.error(`คำสั่ง /${name} ไม่สำเร็จ:`, error instanceof Error ? error.message : error);
    return "ทำคำสั่งไม่สำเร็จ ลองใหม่อีกครั้ง";
  }
}
