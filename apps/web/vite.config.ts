import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/app/",
  plugins: [react()],
  envDir: fileURLToPath(new URL("../../", import.meta.url)),
  server: { port: 3000, strictPort: true },
  preview: { port: 3000, strictPort: true },
});
