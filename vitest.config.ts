import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["{shared,server,client}/test/**/*.test.ts"], testTimeout: 20_000, globalSetup: "server/test/globalSetup.ts" },
});
