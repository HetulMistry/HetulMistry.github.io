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
