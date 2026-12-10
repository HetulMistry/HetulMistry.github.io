import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";
import { SITE_ORIGIN, seoRoutes } from "./src/data/seoRoutes";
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

const escapeAttr = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function setMeta(html: string, attr: "name" | "property", key: string, value: string) {
  const pattern = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`, "s");
  if (!pattern.test(html)) {
    throw new Error(`[seo-section-pages] missing <meta ${attr}="${key}"> in index.html`);
  }
  return html.replace(pattern, `$1${escapeAttr(value)}$2`);
}

/**
 * Writes dist/<section>.html for every route in seoRoutes: the same SPA shell,
 * but with its own <title>, description, canonical and Open Graph URL so each
 * section is indexed as a distinct page (eligible for Google sitelinks).
 */
function seoSectionPagesPlugin(): Plugin {
  return {
    name: "seo-section-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const entry = bundle["index.html"];
      if (!entry || entry.type !== "asset") return;
      const base = String(entry.source);

      for (const route of seoRoutes) {
        const url = `${SITE_ORIGIN}${route.path}`;
        let html = base.replace(
          /<title>[\s\S]*?<\/title>/,
          `<title>${escapeAttr(route.title)}</title>`,
        );
        html = html.replace(
          /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
          `$1${url}$2`,
        );
        html = setMeta(html, "name", "description", route.description);
        html = setMeta(html, "property", "og:title", route.title);
        html = setMeta(html, "property", "og:description", route.description);
        html = setMeta(html, "property", "og:url", url);
        html = setMeta(html, "name", "twitter:title", route.title);
        html = setMeta(html, "name", "twitter:description", route.description);

        this.emitFile({
          type: "asset",
          fileName: `${route.path.slice(1)}.html`,
          source: html,
        });
      }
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
      seoSectionPagesPlugin(),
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
