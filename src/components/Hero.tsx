import { memo } from "react";
import { ArrowRight, Mail, MapPin } from "lucide-react";
import { RuntimeFallback } from "@/components/3d/runtime/RuntimeFallback";
import { SpatialIDESkeleton } from "@/components/ui/skeletons";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { portfolioData } from "@/data/portfolioData";

interface HeroProps {
  canRenderScene: boolean;
  runtimeReady?: boolean;
  onInspectNextSection?: () => void;
}

const Hero = memo(function Hero({
  canRenderScene,
  runtimeReady = false,
  onInspectNextSection,
}: HeroProps) {
  return (
    <section
      id="hero"
      className="pointer-events-none relative min-h-screen overflow-hidden pt-24"
    >
      <div
        className={`dev-grid-bg pointer-events-none absolute inset-0 z-0 ${
          canRenderScene ? "opacity-25" : "opacity-60"
        }`}
      />

      {/* Desktop (lg+) hero right-side preview: skeleton while 3D initializes, or lightweight SVG fallback */}
      {canRenderScene && !runtimeReady && (
        <div className="pointer-events-auto absolute bottom-8 left-[48%] right-6 top-24 z-15 hidden items-center justify-center transition-opacity duration-300 lg:left-[52%] lg:flex">
          <button
            type="button"
            onClick={onInspectNextSection}
            aria-label="Preview Workspace & IDE Showcase"
            className="w-full max-w-xl cursor-pointer text-left transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <SpatialIDESkeleton />
          </button>
        </div>
      )}

      {!canRenderScene && (
        <div className="pointer-events-auto absolute bottom-8 left-[48%] right-6 top-24 z-15 hidden items-center justify-center lg:left-[52%] lg:flex">
          <div className="w-full max-w-md">
            <RuntimeFallback onActivate={onInspectNextSection} />
          </div>
        </div>
      )}

      <div className="pointer-events-none relative z-20 mx-auto flex min-h-[calc(100vh-6rem)] max-w-7xl flex-col justify-center px-6 pb-16">
        <div className="pointer-events-auto w-full min-w-0 max-w-2xl lg:max-w-[54%]">
          <div className="hero-reveal mb-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-md border border-white/10 bg-dark-900/92 px-3 py-1.5 font-mono text-xs text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {portfolioData.hero.statusBadge}
            </div>
          </div>

          <p
            style={{ animationDelay: "40ms" }}
            className="hero-reveal mb-3 font-mono text-xs tracking-wide text-sky-400"
          >
            // {portfolioData.personal.title}
          </p>

          <h1 className="hero-heading-reveal font-display text-5xl font-semibold leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
            {portfolioData.personal.name}
          </h1>

          <p
            style={{ animationDelay: "70ms" }}
            className="hero-reveal mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8"
          >
            {portfolioData.hero.tagline}
          </p>

          <div
            style={{ animationDelay: "100ms" }}
            className="hero-reveal mt-4 flex items-center gap-2 font-mono text-xs text-slate-400"
          >
            <MapPin size={14} className="text-sky-400/80" />
            {portfolioData.personal.location}
          </div>

          <div
            style={{ animationDelay: "130ms" }}
            className="hero-reveal mt-8 flex flex-wrap items-center gap-3"
          >
            <a
              href={portfolioData.hero.cta.primary.link}
              data-primary-cta="true"
              className="group inline-flex items-center gap-2 rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_8px_24px_-6px_rgba(255,255,255,0.28)] transition hover:-translate-y-0.5 hover:bg-slate-100"
            >
              {portfolioData.hero.cta.primary.text}
              <ArrowRight
                size={15}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </a>
            <a
              href={portfolioData.hero.cta.secondary.link}
              className="inline-flex shrink-0 items-center gap-2 rounded-md border border-white/12 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/9"
            >
              <Mail size={15} />
              {portfolioData.hero.cta.secondary.text}
            </a>
          </div>

          {/* Inline fallback for phones and tablets, where the side preview would overlap the copy */}
          {!canRenderScene && (
            <div className="mt-8 max-w-xl lg:hidden">
              <RuntimeFallback onActivate={onInspectNextSection} />
            </div>
          )}

          <div
            style={{ animationDelay: "160ms" }}
            className="hero-reveal mt-10 grid max-w-2xl gap-3 sm:grid-cols-3"
          >
            {portfolioData.hero.focusAreas.map((item) => (
              <SpotlightCard
                key={item.title}
                className="rounded-lg p-4 text-left hover:-translate-y-0.5"
              >
                <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-sky-400">
                  {item.kicker}
                </span>
                <h2 className="mb-1 text-sm font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-400">
                  {item.desc}
                </p>
              </SpotlightCard>
            ))}
          </div>

          {canRenderScene && (
            <div
              style={{ animationDelay: "200ms" }}
              className="hero-reveal mt-6 hidden flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-500 md:flex"
            >
              <span className="tracking-widest text-sky-400/80">
                // RUNTIME
              </span>
              <span className="text-slate-600">—</span>
              <span className="text-slate-400">Beyond the source code.</span>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={onInspectNextSection}
                className="text-slate-400 underline decoration-white/15 underline-offset-4 transition hover:text-sky-300"
              >
                Scroll or click 3D panels to continue
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

export default Hero;
