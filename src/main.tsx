import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import "@/index.css";
import App from "@/App.tsx";
import { initTheme } from "@/lib/theme";
import { applyPerfTierClass } from "@/lib/perfTier";

applyPerfTierClass();
initTheme();

const enableVercelTelemetry =
  import.meta.env.PROD &&
  typeof window !== "undefined" &&
  !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    {enableVercelTelemetry && <Analytics />}
    {enableVercelTelemetry && <SpeedInsights />}
  </StrictMode>,
);
