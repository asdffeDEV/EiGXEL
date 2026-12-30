export interface Config {
  port: number;
  production: boolean;
  databaseUrl?: string;
  adminUsername?: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const production = env.NODE_ENV === "production";
  const databaseUrl = env.DATABASE_URL || undefined;
  if (production && !databaseUrl) throw new Error("ต้องตั้งค่า DATABASE_URL เมื่อรันแบบ production");
  if (!production && databaseUrl) {
    throw new Error("ห้ามใช้ฐานข้อมูลจริงในเครื่องพัฒนา: เอา DATABASE_URL ออกก่อน เกมทดสอบใช้ .data/pglite เอง");
  }
  return {
    port: Number(env.PORT) || 2567,
    production,
    databaseUrl,
    adminUsername: env.ADMIN_USERNAME?.trim() || undefined,
  };
}
