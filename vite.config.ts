import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";
import {
  handleConsoleAuthRequest,
  handleConsolePortfolioRequest,
} from "./api/_lib/console";

function consoleApiPlugin(env: Record<string, string | undefined>): Plugin {
  const mode = env.CONSOLE_SYNC_MODE === "github" ? "github" : "local";

  return {
    name: "portfolio-console-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split("?")[0];
        if (pathname === "/api/console/auth") {
          await handleConsoleAuthRequest(req, res, { mode, env });
          return;
        }
        if (pathname === "/api/console/portfolio") {
          await handleConsolePortfolioRequest(req, res, { mode, env });
          return;
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      consoleApiPlugin(env),
      visualizer({
        open: false,
        gzipSize: true,
        brotliSize: true,
        filename: "stats.html",
      }),
    ],
    // Only proxy /api/* when running `npm run dev:mock` (`vite --mode mock`).
    // `vercel dev` serves /api/* natively, so enabling this unconditionally would loop.
    ...(mode === "mock"
      ? {
          server: {
            proxy: {
              "/api": "http://localhost:3000",
            },
          },
        }
      : {}),
  };
});
