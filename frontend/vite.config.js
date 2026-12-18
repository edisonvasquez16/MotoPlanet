import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(import.meta.dirname, ".."), "");
  const puertoBackend = env.PORT || "3001";
  const destinoBackend = `http://127.0.0.1:${puertoBackend}`;

  return {
    envDir: "..",
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: "serve",
    },
    server: {
      host: "127.0.0.1",
      port: 5173,
      allowedHosts: [
        "motoplanet.com.co",
        "www.motoplanet.com.co",
      ],
      proxy: {
        "/api": { target: destinoBackend, changeOrigin: true },
        "/uploads": { target: destinoBackend, changeOrigin: true },
      },
    },
    plugins: [react()],
  };
});
