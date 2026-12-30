/**
 * Theme switch for phones and weak devices: the new theme fades in behind a line
 * of light that runs down the page. It only animates opacity and transform, which
 * the GPU can do alone. The desktop effects repaint the whole screen every frame.
 */
import type { CinemaSide } from "@/lib/themeCinema";
import { getPerfTier } from "@/lib/perfTier";

const DURATION = 420;

export const prefersLightFx = () =>
  getPerfTier() === "low" || window.matchMedia("(pointer: coarse)").matches;

export function playThemeFade(mutate: () => void, to: CinemaSide) {
  const doc = document as Document & {
    startViewTransition: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
  };
  const root = document.documentElement;
  const fx = document.createElement("div");
  fx.setAttribute("aria-hidden", "true");
  Object.assign(fx.style, {
    position: "fixed",
    inset: "0 0 auto",
    height: "72px",
    zIndex: "2147483000",
    pointerEvents: "none",
    background: `linear-gradient(transparent, ${to.accent}40)`,
    borderBottom: `2px solid ${to.accent}`,
    transform: "translateY(-80px)",
  });
  fx.style.setProperty("view-transition-name", "theme-fx");

  // Hover and focus transitions would all replay under the fade.
  root.dataset.themeSwitching = "";
  const transition = doc.startViewTransition(() => {
    document.body.append(fx);
    mutate();
  });
  transition.ready
    .then(() => {
      const timing = { duration: DURATION, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" } as const;
      root.animate(
        { opacity: [0, 1] },
        { ...timing, pseudoElement: "::view-transition-new(root)" },
      );
      // Moves the snapshot itself, so the live page underneath stays untouched.
      root.animate(
        { transform: ["translateY(-80px)", `translateY(${window.innerHeight}px)`] },
        { ...timing, pseudoElement: "::view-transition-group(theme-fx)" },
      );
    })
    .catch(() => {
      /* transition skipped */
    });
  transition.finished.finally(() => {
    fx.remove();
    delete root.dataset.themeSwitching;
  });
}
