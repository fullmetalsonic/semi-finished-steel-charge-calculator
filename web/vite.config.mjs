import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
const version = JSON.parse(readFileSync(new URL("../desktop/package.json", import.meta.url))).version;
import react from "@vitejs/plugin-react";

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  base: "./",
  build: {
    outDir: "dist/client",
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local"],
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  plugins: [react()],
});
