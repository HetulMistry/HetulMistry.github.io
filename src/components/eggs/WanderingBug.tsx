import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bug } from "lucide-react";
import { useLocation } from "react-router-dom";
import { findEgg, useEggs } from "@/lib/eggs";

/** New places or clicks before the first visit, then before each later one. */
const FIRST_VISIT = 4;
const NEXT_VISIT = 14;
const STAY_MS = 12_000;
const LEAVE_MS = 2_400;

interface Walk {
  /** Where it is heading, in percent of the window width. */
  x: number;
  /** Where it came in from. Never changes during a visit, so the entrance plays once. */
  from: number;
  facing: number;
  dodges: number;
  leaving: boolean;
}

/** The moments when a bug underfoot would be a nuisance, or when the skyline has its own. */
function busy() {
  if (document.hidden || document.querySelector('[role="dialog"]')) return true;
  if (document.activeElement?.matches("input, textarea, select, [contenteditable]")) return true;
  const city = document.querySelector(".skyline-plot")?.getBoundingClientRect();
  return Boolean(city && city.bottom > 0 && city.top < window.innerHeight);
}

/** The skyline's bug, out for a walk along the bottom of whichever page is being explored. */
export function WanderingBug() {
  const caught = useEggs().found.includes("bug");
  return caught ? null : <Loose />;
}

function Loose() {
  const { pathname } = useLocation();
  const [walk, setWalk] = useState<Walk | null>(null);
  const seen = useRef(new Set<string>());
  const needed = useRef(FIRST_VISIT);
  const clicks = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const away = walk === null;

  useEffect(() => {
    if (!away) return;
    let timer = 0;
    const arrive = () => {
      if (busy()) {
        timer = window.setTimeout(arrive, 3000);
        return;
      }
      seen.current.clear();
      needed.current = NEXT_VISIT;
      const fromLeft = Math.random() < 0.5;
      const x = 12 + Math.random() * 74;
      setWalk({
        x,
        from: (fromLeft ? -8 : 108) - x,
        facing: fromLeft ? 90 : -90,
        dodges: 0,
        leaving: false,
      });
    };
    const note = (what: string) => {
      seen.current.add(what);
      if (seen.current.size >= needed.current && !timer)
        timer = window.setTimeout(arrive, 2000 + Math.random() * 5000);
    };
    const onScroll = () =>
      note(`${pathname} ${Math.floor(window.scrollY / (window.innerHeight / 2))}`);
    const onPointerDown = () => note(`click ${clicks.current++}`);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [away, pathname]);

  useEffect(() => {
    if (!walk) return;
    const timer = window.setTimeout(
      () => {
        if (walk.leaving) setWalk(null);
        // Someone is on it with the keyboard, so it waits.
        else if (document.activeElement === button.current) setWalk({ ...walk });
        else {
          const left = walk.x < 50;
          setWalk({ ...walk, x: left ? -8 : 108, facing: left ? -90 : 90, leaving: true });
        }
      },
      walk.leaving ? LEAVE_MS : STAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [walk]);

  if (!walk) return null;

  const dodge = () => {
    if (walk.dodges >= 3 || walk.leaving) return;
    const right = walk.x < 50;
    const x = right ? 56 + Math.random() * 30 : 12 + Math.random() * 30;
    setWalk({ ...walk, x, facing: right ? 90 : -90, dodges: walk.dodges + 1 });
  };

  return (
    <button
      ref={button}
      type="button"
      aria-label="Catch the bug"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") dodge();
      }}
      onClick={() => findEgg("bug")}
      className="wandering-bug fixed z-30 flex h-11 w-11 items-center justify-center text-slate-400 hover:text-amber-400"
      data-leaving={walk.leaving || undefined}
      style={{ left: `${walk.x}%`, "--from": `${walk.from}vw` } as CSSProperties}
    >
      <Bug size={20} strokeWidth={1.5} style={{ transform: `rotate(${walk.facing}deg)` }} />
    </button>
  );
}
