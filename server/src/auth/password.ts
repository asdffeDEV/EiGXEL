import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** ค่ามาตรฐานของ Node: สูงกว่านี้ใช้ CPU มากจนเกมกระตุกบนเครื่องฟรี ค่าถูกเก็บคู่กับแฮชจึงเพิ่มภายหลังได้ เทสต์ลดค่านี้เพื่อให้เร็ว */
export const COST = { n: 2 ** 14, r: 8, p: 1 };
const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer, n: number, r: number, p: number, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, length, { N: n, r, p, maxmem: 256 * n * r }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const { n, r, p } = COST;
  const salt = randomBytes(16);
  const key = await derive(password, salt, n, r, p, KEY_LENGTH);
  return ["scrypt", n, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, n, r, p, salt, key] = stored.split("$");
  const expected = Buffer.from(key!, "base64url");
  const actual = await derive(password, Buffer.from(salt!, "base64url"), Number(n), Number(r), Number(p), expected.length);
  return timingSafeEqual(actual, expected);
}
