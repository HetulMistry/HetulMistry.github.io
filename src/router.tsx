import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Portfolio from "@/page";
import { seoRoutes } from "@/data/seoRoutes";

const ConsolePage = lazy(() => import("@/pages/ConsolePage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const ServerErrorPage = lazy(() => import("@/pages/ServerErrorPage"));
const GatewayTimeoutPage = lazy(() => import("@/pages/GatewayTimeoutPage"));

const RouteFallback = (
  <div className="flex min-h-svh items-center justify-center bg-dark-950 font-mono text-xs text-slate-400">
    Loading...
  </div>
);

export default function AppRouter() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={RouteFallback}>
          <Routes>
            <Route path="/" element={<Portfolio />} />
            {seoRoutes.map((route) => (
              <Route key={route.path} path={route.path} element={<Portfolio />} />
            ))}
            <Route path="/console" element={<ConsolePage />} />
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="/500" element={<ServerErrorPage />} />
            <Route path="/504" element={<GatewayTimeoutPage />} />
            {/* Catch-all → 404 */}
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
