import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// In dev/preview the SPA calls the API with relative paths and Vite proxies
// them to the backend, so no CORS setup is needed locally. In production set
// VITE_API_BASE_URL to the deployed API origin instead.
const apiTarget = process.env.API_PROXY_TARGET || "http://localhost:5000";
const proxy = {
  "/auth": apiTarget,
  "/projects": apiTarget,
  "/ai": apiTarget,
  "/health": apiTarget,
};

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 5173, host: true, proxy },
  build: { target: "esnext", outDir: "dist", sourcemap: true },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
