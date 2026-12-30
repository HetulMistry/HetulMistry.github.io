import { useEffect, useRef, type PointerEvent } from "react";
import { findEgg } from "@/lib/eggs";

const INKS = ["#2964ff", "#5942ff", "#913aff", "#d833cf", "#ff386d", "#ff6034", "#ffad28"];
const LIGHT = 300;
const HEAVY = 700;

/**
 * The name at the foot of the page, set in a variable font. A wave of weight
 * runs through it, letters thicken under the pointer, and a click wakes one up.
 */
export function LiveName({ name }: { name: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...element.querySelectorAll<HTMLElement>("[data-letter]")];
    const weights = letters.map(() => LIGHT);
    let pointer: number | null = null;
    let centers: number[] = [];
    let frame = 0;

    const draw = (now: number) => {
      const wave = ((now * 0.00035) % 1.6) * (letters.length + 4) - 2;
      const reach = element.clientWidth / 5;
      centers = letters.map((letter) => letter.offsetLeft + letter.offsetWidth / 2);
      letters.forEach((letter, i) => {
        const near =
          pointer === null
            ? Math.max(0, 1 - Math.abs(i - wave) / 2.5)
            : Math.max(0, 1 - Math.abs(centers[i]! - pointer) / reach);
        weights[i]! += (LIGHT + (HEAVY - LIGHT) * near - weights[i]!) * 0.14;
        letter.style.fontVariationSettings = `"wght" ${weights[i]!.toFixed(0)}`;
      });
      frame = requestAnimationFrame(draw);
    };
    const onMove = (event: globalThis.PointerEvent) => {
      pointer = event.clientX - element.getBoundingClientRect().left;
    };
    const onLeave = () => {
      pointer = null;
    };

    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry?.isIntersecting) frame = requestAnimationFrame(draw);
    });
    view.observe(element);
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      view.disconnect();
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const wake = (event: PointerEvent<HTMLDivElement>) => {
    const letter = (event.target as HTMLElement).closest<HTMLElement>("[data-letter]");
    if (!letter) return;
    letter.style.color = INKS[Number(letter.dataset.letter) % INKS.length]!;
    letter.dataset.awake = "";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      letter.animate?.(
        [
          { transform: "none" },
          { transform: "translateY(-0.22em) rotate(-6deg)", offset: 0.35 },
          { transform: "translateY(0.03em)", offset: 0.75 },
          { transform: "none" },
        ],
        { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    if (!root.current?.querySelector("[data-letter]:not([data-awake])")) findEgg("letters");
  };

  return (
    <div
      ref={root}
      aria-hidden="true"
      onPointerDown={wake}
      className="live-name relative flex select-none justify-between font-display leading-[1.15] tracking-tighter text-white"
    >
      {[...name].map((letter, i) =>
        letter === " " ? (
          <span key={i} className="w-[0.18em]" />
        ) : (
          <span key={i} data-letter={i} className="inline-block cursor-pointer transition-colors duration-300">
            {letter}
          </span>
        ),
      )}
    </div>
  );
}
