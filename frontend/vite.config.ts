import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { ViteUserConfig } from "vitest/config";

export default {
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "^/api/": {
        target: "http://127.0.0.1:8000",
        rewrite: (path) => path.replace(/^\/api\//, "/"),
      },
    },
  },
  test: {
    setupFiles: ["./src/test-setup.ts"],
    testTimeout: 15_000,
  },
} satisfies ViteUserConfig;
