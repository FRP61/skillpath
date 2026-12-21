import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { UserConfig } from "vite";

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
} satisfies UserConfig;
