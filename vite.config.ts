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
  const shouldAnalyze = env.ANALYZE === "true";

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
      ...(shouldAnalyze
        ? [
          visualizer({
            open: false,
            gzipSize: true,
            brotliSize: true,
            filename: "stats.html",
          }),
        ]
        : []),
    ],
    build: {
      // Three.js (vendor-three) is ~700 KB minified and loaded strictly on-demand
      // after Hero first paint via lazy RuntimeCanvas.
      chunkSizeWarningLimit: 750,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: "vendor-react",
                priority: 50,
                test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler|react-router(?:-dom)?)[\\/]/,
              },
              {
                name: "vendor-three",
                priority: 40,
                test: /[\\/]node_modules[\\/]three[\\/]/,
              },
              {
                name: "vendor-r3f",
                priority: 35,
                test: /[\\/]node_modules[\\/]@react-three[\\/]/,
              },
              {
                name: "vendor-motion",
                priority: 30,
                test: /[\\/]node_modules[\\/](?:framer-motion|motion-dom|motion-utils)[\\/]/,
              },
            ],
          },
        },
      },
    },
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
