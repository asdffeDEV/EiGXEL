import type { ZoneId } from "@mmo/shared";

export type Me = { username: string; isAdmin: boolean };

const OFFLINE = "ติดต่อเซิร์ฟเวอร์ไม่ได้ ลองใหม่อีกครั้ง";
const RETRY_MS = 3000;
const SHOW_WAITING_MS = 2000;

async function call(path: string, body?: unknown): Promise<Response> {
  try {
    return await fetch(`/api/${path}`, body === undefined ? {} : {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(OFFLINE);
  }
}

async function ok(response: Response): Promise<Response> {
  if (response.ok) return response;
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  throw Object.assign(new Error(body?.error ?? OFFLINE), { code: response.status });
}

export const api = {
  async me(): Promise<Me | null> {
    const response = await call("me");
    return response.status === 401 ? null : (await ok(response)).json();
  },
  /** พื้นที่ที่ตัวละครอยู่ เซิร์ฟเวอร์เปิดห้องรอไว้ให้แล้ว */
  enter: async (): Promise<ZoneId> => ((await (await ok(await call("enter", {}))).json()) as { zone: ZoneId }).zone,
  login: async (username: string, password: string): Promise<Me> => (await ok(await call("login", { username, password }))).json(),
  register: async (username: string, password: string): Promise<Me> => (await ok(await call("register", { username, password }))).json(),
  logout: async (): Promise<void> => void (await ok(await call("logout", {}))),
  changePassword: async (current: string, next: string): Promise<void> => void (await ok(await call("password", { current, next }))),
};

/** เซิร์ฟเวอร์ฟรีหลับเมื่อไม่มีคนเล่น การเรียกครั้งแรกจึงอาจค้างราว 1 นาที */
export async function waitForServer(onWaiting: () => void): Promise<void> {
  const timer = setTimeout(onWaiting, SHOW_WAITING_MS);
  try {
    while (!(await fetch("/healthz").then((r) => r.ok, () => false))) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  } finally {
    clearTimeout(timer);
  }
}
