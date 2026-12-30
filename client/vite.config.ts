import { defineConfig } from "vite";

export default defineConfig({
  server: { proxy: { "/api": "http://localhost:2567", "/healthz": "http://localhost:2567" } },
  build: { chunkSizeWarningLimit: 2000 },
});
