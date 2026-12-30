import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import Portfolio from "@/page";
import { allRoutes, findRoute, STYLENOME_ROUTE } from "@/data/seoRoutes";

const SectionPage = lazy(() => import("@/pages/SectionPage"));
const EggLayer = lazy(() => import("@/components/eggs/EggLayer"));
const ConsolePage = lazy(() => import("@/pages/ConsolePage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const ServerErrorPage = lazy(() => import("@/pages/ServerErrorPage"));
const GatewayTimeoutPage = lazy(() => import("@/pages/GatewayTimeoutPage"));

const RouteFallback = (
  <div className="flex min-h-svh items-center justify-center bg-dark-950 font-mono text-xs text-slate-400">
    Loading...
  </div>
);

/**
 * Home and /projects show the whole site, and so does every section link followed
 * from there. Arriving straight at /about, /skills or /contact shows that page
 * on its own, so each address has different content.
 */
function Site() {
  const { pathname } = useLocation();
  const route = findRoute(pathname);
  const opensFull = !route || route.path === "/projects";
  const [full, setFull] = useState(opensFull);
  if (opensFull && !full) setFull(true);

  const own = route === STYLENOME_ROUTE || (route && !full && !opensFull);
  return (
    <>
      {own ? <SectionPage key={route.path} route={route} /> : <Portfolio />}
      <Suspense fallback={null}>
        <EggLayer />
      </Suspense>
    </>
  );
}

/** Sends an unknown address to /404 and remembers what was asked for. */
function Lost() {
  const { pathname } = useLocation();
  return <Navigate to="/404" replace state={{ from: pathname }} />;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={RouteFallback}>
          <Routes>
            <Route element={<Site />}>
              <Route path="/" />
              {allRoutes.map((route) => (
                <Route key={route.path} path={route.path} />
              ))}
            </Route>
            <Route path="/console" element={<ConsolePage />} />
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="/500" element={<ServerErrorPage />} />
            <Route path="/504" element={<GatewayTimeoutPage />} />
            {/* Catch-all → 404 */}
            <Route path="*" element={<Lost />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
