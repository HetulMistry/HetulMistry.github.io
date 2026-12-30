export const PORTFOLIO_REVEAL_EVENT = "portfolio:reveal-section";

/** Dispatches a section reveal event so lazy below-the-fold panels begin hydrating before smooth scroll finishes. */
export function revealPortfolioSection(id: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ id: string }>(PORTFOLIO_REVEAL_EVENT, {
      detail: { id },
    }),
  );
}

const FOLLOW_MS = 2500;
const TAKEOVER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
let stopFollowing: (() => void) | null = null;

/** Ends a jump that is still being kept on target. */
export function cancelSectionScroll() {
  stopFollowing?.();
}

/**
 * Smooth-scrolls to a section and stays aimed at it while lazy sections above
 * it load and change the page height. Any input from the visitor takes over.
 */
export function smoothScrollToSection(id: string) {
  cancelSectionScroll();
  const target = document.getElementById(id);
  if (!target) return;
  const aim = () => target.scrollIntoView({ behavior: "smooth" });
  aim();
  if (typeof ResizeObserver === "undefined") return;

  let height = document.body.offsetHeight;
  const observer = new ResizeObserver(() => {
    if (document.body.offsetHeight === height) return;
    height = document.body.offsetHeight;
    aim();
  });
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    for (const type of TAKEOVER_EVENTS) window.removeEventListener(type, stop);
    if (stopFollowing === stop) stopFollowing = null;
  };
  const timer = window.setTimeout(stop, FOLLOW_MS);
  observer.observe(document.body);
  for (const type of TAKEOVER_EVENTS) {
    window.addEventListener(type, stop, { passive: true });
  }
  stopFollowing = stop;
}
