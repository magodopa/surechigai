import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const appSrc = fileURLToPath(new URL("../mobile/src", import.meta.url));

export default defineConfig({
  plugins: [react()],
  base: "./",
  resolve: { alias: { "@app": appSrc }, dedupe: ["react", "react-dom"] },
  server: {
    port: 1430,
    fs: { allow: [".."] },
    proxy: { "/ws": { target: "ws://localhost:1432", ws: true } },
  },
});
