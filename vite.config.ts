import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { visualizer } from "rollup-plugin-visualizer";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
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
}));
