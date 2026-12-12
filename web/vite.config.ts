import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** Where `smoothie --dev` leaves its token. Read per request, since the engine may restart. */
function engineToken(): string | null {
  const home =
    process.env.SMOOTHIE_HOME ?? join(homedir(), "Library", "Application Support", "Smoothie");
  try {
    return readFileSync(join(home, "dev-token"), "utf8").trim();
  } catch {
    return null;
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "127.0.0.1",
    port: 5317,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5318",
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (req) => {
            const token = engineToken();
            if (token) req.setHeader("authorization", `Bearer ${token}`);
          });
        },
      },
    },
  },
});
