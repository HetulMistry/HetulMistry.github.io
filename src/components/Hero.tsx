import { memo } from "react";
import { RuntimeFallback } from "@/components/3d/runtime/RuntimeFallback";
import { DotField } from "@/components/ui/dot-field";
import { SourceName } from "@/components/ui/source-name";
import { SpatialIDESkeleton } from "@/components/ui/skeletons";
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
      <DotField />

      {/* Desktop (lg+) hero right-side preview: skeleton while 3D initializes, or lightweight SVG fallback */}
      {canRenderScene && !runtimeReady && (
        <div className="pointer-events-auto absolute bottom-8 left-[48%] right-6 top-24 z-15 hidden items-center justify-center transition-opacity duration-300 lg:left-[52%] lg:flex">
          <button
            type="button"
            onClick={onInspectNextSection}
            aria-label="Preview Workspace & IDE Showcase"
            className="w-full max-w-xl cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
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

      <div className="pointer-events-none relative z-20 mx-auto flex min-h-[calc(100vh-6rem)] max-w-7xl flex-col justify-center px-6 pb-16 lg:pb-20">
        <div className="pointer-events-auto w-full min-w-0 max-w-2xl lg:max-w-[52%]">
          <p
            className="hero-reveal mb-5 font-mono text-sm text-slate-400"
            aria-hidden="true"
          >
            <span className="text-emerald-400">~/portfolio</span>{" "}
            <span className="text-sky-400">$</span> whoami
          </p>

          <SourceName name={portfolioData.personal.name} />

          <p
            style={{ animationDelay: "70ms" }}
            className="hero-reveal mt-7 max-w-xl text-pretty text-lg leading-8 text-slate-300 sm:text-xl lg:max-w-lg"
          >
            {portfolioData.hero.tagline}
          </p>

          <div
            style={{ animationDelay: "130ms" }}
            className="hero-reveal mt-8 flex flex-wrap items-center gap-3"
          >
            <a
              href={portfolioData.hero.cta.primary.link}
              className="key key-primary h-12 px-6 text-base font-semibold"
            >
              {portfolioData.hero.cta.primary.text}
            </a>
            <a
              href={portfolioData.hero.cta.secondary.link}
              className="key h-12 px-6 text-base font-semibold"
            >
              {portfolioData.hero.cta.secondary.text}
            </a>
          </div>

          <p className="hero-reveal mt-8 font-mono text-sm text-slate-400">
            # {portfolioData.hero.statusBadge}
          </p>

          {/* Inline fallback for phones and tablets, where the side preview would overlap the copy */}
          {!canRenderScene && (
            <div className="mt-12 max-w-xl lg:hidden">
              <RuntimeFallback onActivate={onInspectNextSection} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
});

export default Hero;
