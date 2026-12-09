/**
 * Coarse device performance tier, computed once.
 *  - "low":  potato devices (<=2GB RAM / <=2 cores / save-data) -> 2D layout, no heavy effects
 *  - "mid":  modest devices (<=4GB RAM / <=4 cores) -> 3D kept, cheaper rendering
 *  - "high": everything else
 */
export type PerfTier = "low" | "mid" | "high";

let cached: PerfTier | null = null;

export function getPerfTier(): PerfTier {
  if (cached) return cached;
  if (typeof navigator === "undefined") return (cached = "high");
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  const mem = nav.deviceMemory ?? 8;
  const cores = nav.hardwareConcurrency ?? 8;
  if (mem <= 2 || cores <= 2 || nav.connection?.saveData === true) {
    cached = "low";
  } else if (mem <= 4 || cores <= 4) {
    cached = "mid";
  } else {
    cached = "high";
  }
  return cached;
}

/** Tags <html> so CSS can scale back effects on weaker devices. */
export function applyPerfTierClass() {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.perf = getPerfTier();
}
