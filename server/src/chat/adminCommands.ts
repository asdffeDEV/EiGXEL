import { CLOSE } from "@mmo/shared";
import { AuthError, type Accounts, type SessionUser, usernameKey } from "../auth/accounts.ts";
import type { Command } from "./chat.ts";

export interface AdminContext {
  accounts: Accounts;
  actor: SessionUser;
  kick(accountId: string, closeCode: number): void;
  setMuted(accountId: string, until: Date | null): void;
}

const HELP = "คำสั่ง: /mute ชื่อ [นาที], /unmute ชื่อ, /ban ชื่อ, /unban ชื่อ, /resetpw ชื่อ";
const DEFAULT_MUTE_MINUTES = 60;
const MAX_MUTE_MINUTES = 60 * 24 * 365;

/** คืนข้อความตอบกลับที่แสดงเฉพาะผู้ดูแล */
export async function runAdminCommand({ name, args }: Command, ctx: AdminContext): Promise<string> {
  const target = args[0];
  if (!["mute", "unmute", "ban", "unban", "resetpw"].includes(name) || !target) return HELP;
  if (usernameKey(target) === usernameKey(ctx.actor.username)) return "ใช้คำสั่งนี้กับตัวเองไม่ได้";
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
