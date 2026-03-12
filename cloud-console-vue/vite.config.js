import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_PROXY_TARGET || "http://127.0.0.1:9080";

  return {
    base: "/",
    plugins: [vue(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src")
      }
    },
    server: {
      host: "0.0.0.0",
      port: 5174,
      fs: {
        allow: [path.resolve(__dirname, "..")]
      },
      proxy: proxyTarget
        ? {
            "/api": {
              target: proxyTarget,
              changeOrigin: true
            },
            "/healthz": {
              target: proxyTarget,
              changeOrigin: true
            }
          }
        : undefined
    },
    build: {
      outDir: path.resolve(__dirname, "../cloud-public"),
      emptyOutDir: false,
      sourcemap: true
    }
  };
});
