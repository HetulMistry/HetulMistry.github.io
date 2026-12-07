export function SpatialIDESkeleton() {
  return (
    <div
      aria-label="Loading 3D Spatial IDE"
      className="surface-card relative overflow-hidden rounded-xl border border-white/10 p-4 shadow-2xl"
    >
      {/* Header + Tabs Skeleton */}
      <div className="mb-3 flex items-center justify-between border-b border-white/8 pb-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/12" />
          <span className="skeleton-block ml-2 h-3 w-36 rounded" />
        </div>
        <div className="flex gap-2">
          <span className="skeleton-block h-5 w-16 rounded" />
          <span className="skeleton-block h-5 w-14 rounded" />
        </div>
      </div>

      {/* Explorer + Editor Split Skeleton */}
      <div className="grid grid-cols-[120px_1fr] gap-3">
        <div className="space-y-2 border-r border-white/8 pr-3">
          <span className="skeleton-block block h-3 w-16 rounded" />
          <span className="skeleton-block block h-4 w-full rounded" />
          <span className="skeleton-block block h-4 w-5/6 rounded" />
          <span className="skeleton-block block h-4 w-full rounded" />
          <span className="skeleton-block block h-4 w-4/5 rounded" />
          <span className="skeleton-block block h-4 w-3/4 rounded" />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="skeleton-block h-4 w-40 rounded" />
            <span className="skeleton-block h-5 w-14 rounded" />
          </div>
          <span className="skeleton-block block h-3 w-full rounded" />
          <span className="skeleton-block block h-3 w-4/5 rounded" />
          <div className="skeleton-block h-28 w-full rounded-lg border border-white/6" />
          <div className="flex gap-2">
            <span className="skeleton-block h-5 w-16 rounded" />
            <span className="skeleton-block h-5 w-20 rounded" />
            <span className="skeleton-block h-5 w-14 rounded" />
          </div>
        </div>
      </div>

      {/* Terminal + Status Skeleton */}
      <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-2.5">
        <span className="skeleton-block h-3 w-28 rounded" />
        <span className="font-mono text-[10px] tracking-wider text-sky-400/70">
          INITIALIZING 3D RUNTIME...
        </span>
      </div>
    </div>
  );
}

export function PortfolioIDESkeleton() {
  return (
    <section
      id="projects"
      aria-label="Loading Workspace & IDE Showcase"
      className="section-shell"
    >
      <div className="mx-auto max-w-7xl px-6">
        <div className="section-heading">
          <span className="skeleton-block mb-3 block h-3.5 w-28 rounded" />
          <span className="skeleton-block mb-3 block h-9 w-80 max-w-full rounded" />
          <span className="skeleton-block block h-4 w-96 max-w-full rounded" />
        </div>
        <div
          className="surface-card flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 p-5"
          style={{ height: "min(640px, max(480px, calc(100vh - 260px)))" }}
        >
          <div className="flex items-center justify-between border-b border-white/8 pb-4">
            <span className="skeleton-block h-5 w-48 rounded" />
            <span className="skeleton-block h-6 w-32 rounded" />
          </div>
          <div className="my-4 grid flex-1 gap-4 md:grid-cols-[220px_1fr]">
            <div className="hidden space-y-2.5 border-r border-white/8 pr-4 md:block">
              <span className="skeleton-block block h-4 w-28 rounded" />
              <span className="skeleton-block block h-5 w-full rounded" />
              <span className="skeleton-block block h-5 w-5/6 rounded" />
              <span className="skeleton-block block h-5 w-4/5 rounded" />
              <span className="skeleton-block block h-5 w-full rounded" />
            </div>
            <div className="space-y-4">
              <span className="skeleton-block block h-7 w-64 rounded" />
              <span className="skeleton-block block h-4 w-full rounded" />
              <span className="skeleton-block block h-48 w-full rounded-lg" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-white/8 pt-3">
            <span className="skeleton-block h-3.5 w-32 rounded" />
            <span className="skeleton-block h-3.5 w-24 rounded" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function IdeBufferSkeleton() {
  return (
    <div className="space-y-4 p-6">
      <div className="flex items-center justify-between border-b border-white/8 pb-3">
        <span className="skeleton-block h-5 w-40 rounded" />
        <span className="skeleton-block h-6 w-28 rounded" />
      </div>
      <span className="skeleton-block block h-6 w-56 rounded" />
      <span className="skeleton-block block h-4 w-full rounded" />
      <span className="skeleton-block block h-4 w-4/5 rounded" />
      <span className="skeleton-block block h-44 w-full rounded-lg" />
      <div className="flex gap-2">
        <span className="skeleton-block h-6 w-16 rounded" />
        <span className="skeleton-block h-6 w-20 rounded" />
        <span className="skeleton-block h-6 w-16 rounded" />
      </div>
    </div>
  );
}

export function AboutSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-6">
      <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <span className="skeleton-block block h-3.5 w-32 rounded" />
          <span className="skeleton-block block h-9 w-80 max-w-full rounded" />
          <span className="skeleton-block block h-4 w-96 max-w-full rounded" />
        </div>
        <div className="hidden h-44 w-64 shrink-0 rounded-xl border border-white/6 bg-white/1.5 lg:block" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <div className="surface-card h-56 rounded-lg p-6">
            <span className="skeleton-block mb-3 block h-6 w-44 rounded" />
            <span className="skeleton-block mb-4 block h-4 w-full rounded" />
            <div className="grid grid-cols-2 gap-4 pt-4">
              <span className="skeleton-block h-10 rounded" />
              <span className="skeleton-block h-10 rounded" />
              <span className="skeleton-block h-10 rounded" />
              <span className="skeleton-block h-10 rounded" />
            </div>
          </div>
          <div className="surface-card h-36 rounded-lg p-5">
            <span className="skeleton-block mb-3 block h-4 w-40 rounded" />
            <span className="skeleton-block mb-2 block h-4 w-full rounded" />
            <span className="skeleton-block block h-4 w-3/4 rounded" />
          </div>
        </div>
        <div className="surface-card h-[380px] rounded-lg p-6">
          <span className="skeleton-block mb-4 block h-5 w-48 rounded" />
          <div className="space-y-3">
            <span className="skeleton-block block h-10 w-full rounded" />
            <span className="skeleton-block block h-10 w-full rounded" />
            <span className="skeleton-block block h-10 w-full rounded" />
            <span className="skeleton-block block h-10 w-full rounded" />
            <span className="skeleton-block block h-10 w-full rounded" />
          </div>
        </div>
      </div>
      <div className="surface-card mt-10 h-52 rounded-lg p-6">
        <span className="skeleton-block mb-4 block h-5 w-36 rounded" />
        <span className="skeleton-block block h-28 w-full rounded" />
      </div>
    </div>
  );
}

export function SkillsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-6">
      <div className="mb-12 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <span className="skeleton-block block h-3.5 w-24 rounded" />
          <span className="skeleton-block block h-9 w-80 max-w-full rounded" />
          <span className="skeleton-block block h-4 w-96 max-w-full rounded" />
        </div>
        <div className="hidden h-44 w-64 shrink-0 rounded-xl border border-white/6 bg-white/1.5 lg:block" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="surface-card h-48 rounded-lg p-6">
            <span className="skeleton-block mb-3 block h-5 w-44 rounded" />
            <span className="skeleton-block mb-5 block h-4 w-full rounded" />
            <div className="flex flex-wrap gap-2">
              <span className="skeleton-block h-7 w-16 rounded" />
              <span className="skeleton-block h-7 w-20 rounded" />
              <span className="skeleton-block h-7 w-18 rounded" />
              <span className="skeleton-block h-7 w-14 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-6">
      <div className="grid gap-8 border-y border-white/10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div className="space-y-3">
          <span className="skeleton-block block h-3.5 w-24 rounded" />
          <span className="skeleton-block block h-8 w-72 max-w-full rounded" />
          <span className="skeleton-block block h-4 w-full rounded" />
          <span className="skeleton-block mt-4 block h-9 w-48 rounded" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="surface-card h-32 rounded-lg p-5">
              <span className="skeleton-block mb-6 block h-5 w-5 rounded" />
              <span className="skeleton-block mb-2 block h-4 w-20 rounded" />
              <span className="skeleton-block block h-3 w-24 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
