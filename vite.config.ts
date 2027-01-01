import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";
import { execFileSync } from "child_process";
import { SITE_ORIGIN, allRoutes, type SeoRoute } from "./src/data/seoRoutes";
import { renderLlmsFullTxt, renderLlmsTxt, renderPageMarkdown } from "./src/data/llmsText";
import { renderStaticBody, renderStructuredData } from "./src/data/staticPages";
import {
  handleConsoleAuthRequest,
  handleConsolePortfolioRequest,
} from "./api/_lib/console";
import { handleBrowserPageRequest } from "./api/_lib/browser";
import { loadBrowserPolicy } from "./api/_lib/browserPolicy";
import { createBrowserServer } from "./server/browser/server";
import vercelConfig from "./vercel.json" with { type: "json" };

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

/** Serves /api/browser/page in `vite` and `vite preview`, like Vercel does in production. */
function browserApiPlugin(): Plugin {
  const attach = (middlewares: Connect.Server) => {
    middlewares.use((req, res, next) => {
      if (req.url?.split("?")[0] !== "/api/browser/page") return next();
      void handleBrowserPageRequest(req, res);
    });
  };
  return {
    name: "ide-browser-api",
    configureServer: (server) => {
      attach(server.middlewares);
      // Development gets the real streamed browser with no extra process.
      const stream = createBrowserServer({
        allowOrigin: (origin) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),
      });
      server.httpServer?.on("upgrade", (req, socket, head) => {
        stream.handleUpgrade(req, socket, head);
      });
      server.httpServer?.once("close", () => void stream.close());
    },
    configurePreviewServer: (server) => attach(server.middlewares),
  };
}

/** Sends the headers from vercel.json in `vite preview`, so tests run under the real policy. */
function vercelHeadersPlugin(): Plugin {
  const rules = vercelConfig.headers.map(({ source, headers }) => ({
    pattern: new RegExp(`^${source}$`),
    headers,
  }));
  return {
    name: "vercel-headers",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split("?")[0] ?? "/";
        for (const { pattern, headers } of rules) {
          if (pattern.test(pathname)) headers.forEach(({ key, value }) => res.setHeader(key, value));
        }
        next();
      });
    },
  };
}

/**
 * Lets the page frame the owner's projects and the playground, nothing else. The
 * visitor's browser enforces it, also when a link inside a framed project leads
 * away. The rest of the policy is in vercel.json, where every page except
 * playground-frame.html also refuses to be framed.
 */
function frameGuardPlugin(): Plugin {
  return {
    name: "ide-frame-guard",
    transformIndexHtml() {
      const { places } = loadBrowserPolicy();
      const own = new URL(SITE_ORIGIN).hostname.replace(/^www\./, "");
      const hosts = places.filter((p) => !p.path && p.host !== own).map((p) => p.host);
      const sources = hosts.flatMap((host) => [`https://${host}`, `https://www.${host}`]);
      return [
        {
          tag: "meta",
          injectTo: "head-prepend",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: `frame-src ${["'self'", ...sources].join(" ")}`,
          },
        },
      ];
    },
  };
}

const escapeAttr = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function setMeta(html: string, attr: "name" | "property", key: string, value: string) {
  const pattern = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`, "s");
  if (!pattern.test(html)) {
    throw new Error(`[seo-pages] missing <meta ${attr}="${key}"> in index.html`);
  }
  return html.replace(pattern, `$1${escapeAttr(value)}$2`);
}

/** Date of the last content change, for the sitemap. Undefined outside a git checkout. */
function lastContentChange(): string | undefined {
  try {
    return (
      execFileSync("git", ["log", "-1", "--format=%cs", "--", "src/data", "src/components"], {
        encoding: "utf8",
      }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

/**
 * Writes one HTML file per route with its own title, description, canonical,
 * structured data and readable text, so each URL can be indexed as a separate
 * page. Also writes noindex shells for the 404 and private pages, the sitemap,
 * and the Markdown files for AI assistants (llms.txt).
 */
function seoPagesPlugin(): Plugin {
  return {
    name: "seo-pages",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const entry = bundle["index.html"];
      if (!entry || entry.type !== "asset") return;
      const base = String(entry.source);
      const root = '<div id="root"></div>';
      if (!base.includes(root)) throw new Error("[seo-pages] missing empty #root in index.html");

      const render = (route?: SeoRoute) => {
        let html = base;
        if (route) {
          const url = `${SITE_ORIGIN}${route.path}`;
          html = html
            .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeAttr(route.title)}</title>`)
            .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${url}$2`);
          html = setMeta(html, "name", "description", route.description);
          html = setMeta(html, "property", "og:title", route.title);
          html = setMeta(html, "property", "og:description", route.description);
          html = setMeta(html, "property", "og:url", url);
          html = setMeta(html, "name", "twitter:title", route.title);
          html = setMeta(html, "name", "twitter:description", route.description);
        }
        const markdown = route
          ? `<link rel="alternate" type="text/markdown" href="${route.path}.md" />`
          : `<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt" />`;
        return html
          .replace(
            "</head>",
            () => `${markdown}<script type="application/ld+json">${renderStructuredData(route)}</script></head>`,
          )
          .replace(root, () => `<div id="root">${renderStaticBody(route)}</div>`);
      };
      const emit = (fileName: string, source: string) =>
        this.emitFile({ type: "asset", fileName, source });

      for (const route of allRoutes) {
        emit(`${route.path.slice(1)}.html`, render(route));
        emit(`${route.path.slice(1)}.md`, renderPageMarkdown(route));
      }
      emit("llms.txt", renderLlmsTxt());
      emit("llms-full.txt", renderLlmsFullTxt());

      const shell = setMeta(base, "name", "robots", "noindex")
        .replace(/\s*<link\s+rel="canonical"[^>]*>/, "")
        .replace(/<title>[\s\S]*?<\/title>/, "<title>Hetul Mistry</title>");
      emit("404.html", shell);
      emit("console.html", shell);

      const lastmod = lastContentChange();
      const urls = ["/", ...allRoutes.map((route) => route.path)]
        .map(
          (route) =>
            `  <url><loc>${SITE_ORIGIN}${route}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
        )
        .join("\n");
      emit(
        "sitemap.xml",
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      );

      entry.source = render();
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
      vercelHeadersPlugin(),
      browserApiPlugin(),
      frameGuardPlugin(),
      seoPagesPlugin(),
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
