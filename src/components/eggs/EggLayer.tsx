import { useEffect, useRef, useState } from "react";
import { Bug, Check, GitBranch, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { WanderingBug } from "@/components/eggs/WanderingBug";
import { EGGS, findEgg, useEggs } from "@/lib/eggs";
import {
  applyPresetAnimated,
  setThemeFx,
  THEME_PRESETS,
  useTheme,
  useThemeFx,
  type CustomTheme,
} from "@/lib/theme";

const KONAMI =
  "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a";
const SECRET = "stylenome";
const SWATCHES = ["#2964ff", "#5942ff", "#913aff", "#d833cf", "#ff386d", "#ff6034", "#ffad28"];
const LINE = 24;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** The editor-style status bar and every easter egg that lives outside a section. */
export default function EggLayer() {
  const { theme, customTheme } = useTheme();
  const fx = useThemeFx();
  const { latest } = useEggs();
  const [handOpen, setHandOpen] = useState(false);
  const before = useRef<CustomTheme | null>(null);

  useEffect(() => {
    const keys: string[] = [];
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      keys.push(event.key.length === 1 ? event.key.toLowerCase() : event.key);
      if (keys.length > 10) keys.shift();

      if (keys.join(" ") === KONAMI) {
        findEgg("konami");
        const matrix = THEME_PRESETS.find((preset) => preset.id === "matrix")!;
        const leaving = customTheme?.id === "matrix";
        if (!leaving) before.current = customTheme;
        setThemeFx("matrix");
        applyPresetAnimated(leaving ? before.current : matrix);
        setThemeFx(fx);
      } else if (keys.join("").endsWith(SECRET)) {
        findEgg("palette");
        setHandOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [customTheme, fx]);

  useEffect(() => {
    const host = window as Window & { hetul?: () => string };
    host.hetul = () => {
      findEgg("console");
      return "Nice to meet you. contact@hetulmistry.tech";
    };
    console.info(
      "%cYou opened the console, so you probably build things too.\n%cRun hetul() to say hi.",
      "font:600 14px system-ui",
      "font:13px ui-monospace,monospace",
    );
    return () => {
      delete host.hetul;
    };
  }, []);

  return (
    <>
      <StatusBar themeName={customTheme?.name ?? (theme === "light" ? "Default Light" : "Default Dark")} />
      <WanderingBug />
      {latest && <FoundToast key={latest.n} id={latest.id} />}
      {handOpen && (
        <SwatchHand
          onClose={() => setHandOpen(false)}
          onPick={(accent) => {
            setHandOpen(false);
            applyPresetAnimated({
              id: "custom",
              name: "stylenome",
              base: theme,
              accent,
              bg: theme === "light" ? "#edf1f6" : "#0b0e14",
            });
          }}
        />
      )}
    </>
  );
}

function StatusBar({ themeName }: { themeName: string }) {
  const { pathname } = useLocation();
  const { found } = useEggs();
  const [open, setOpen] = useState(false);
  const place = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);

  // Written straight to the DOM so scrolling never re-renders React.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const middle = window.innerHeight / 2;
      const current = ["projects", "about", "skills", "contact"].findLast((id) => {
        const element = document.getElementById(id);
        return element && element.getBoundingClientRect().top < middle;
      });
      const path = current ?? (pathname === "/" ? "" : pathname.slice(1));
      if (place.current) place.current.textContent = path ? `~/${path}` : "~/";
      if (line.current) {
        const total = Math.ceil(document.documentElement.scrollHeight / LINE);
        line.current.textContent = `Ln ${Math.floor(window.scrollY / LINE) + 1} of ${total}`;
      }
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="status-bar fixed bottom-0 left-0 right-(--removed-body-scroll-bar-size,0px) z-40 hidden h-7 items-center gap-6 px-4 lg:flex"
    >
      <span className="flex items-center gap-1.5">
        <GitBranch size={12} aria-hidden /> main
      </span>
      <span ref={place}>~/</span>
      <span className="ml-auto">{themeName}</span>
      <span ref={line} className="min-w-28 text-right tabular-nums" />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-full items-center gap-1.5 px-2 hover:bg-white/8 hover:text-white"
      >
        <Bug size={12} aria-hidden />
        {found.length} of {EGGS.length} bugs fixed
      </button>

      {open && (
        <div className="desk-window absolute bottom-9 right-4 max-h-[70vh] w-96 overflow-y-auto! font-sans" style={{ position: "absolute" }} data-front="true">
          <p className="border-b border-white/10 px-5 py-4 text-sm font-medium text-white">
            {EGGS.length} bugs are hidden on this site
          </p>
          <ul className="px-5 py-2">
            {EGGS.map((egg) => {
              const done = found.includes(egg.id);
              return (
                <li key={egg.id} className="flex gap-3 py-2 text-sm leading-6">
                  {done ? (
                    <Check size={16} className="mt-1 shrink-0 text-emerald-400" aria-label="Fixed" />
                  ) : (
                    <Bug size={16} className="mt-1 shrink-0 text-slate-500" aria-label="Open" />
                  )}
                  <span className={done ? "text-slate-400" : "text-slate-200"}>
                    {done ? egg.done : egg.hint}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function FoundToast({ id }: { id: (typeof EGGS)[number]["id"] }) {
  const { found } = useEggs();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 4500);
    return () => window.clearTimeout(timer);
  }, []);
  const egg = EGGS.find((item) => item.id === id);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-60 flex justify-center lg:bottom-12">
      {visible && egg && (
        <p className="desk-window hero-reveal px-5 py-3.5 text-sm text-slate-200" data-front="true">
          {egg.done}.{" "}
          <span className="text-slate-400">
            {found.length} of {EGGS.length} bugs fixed.
          </span>
        </p>
      )}
    </div>
  );
}

function SwatchHand({ onPick, onClose }: { onPick: (hex: string) => void; onClose: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    first.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previous?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Pick a Stylenome color for this site"
      className="fixed inset-0 z-60 flex items-end justify-center bg-black/50 pb-24"
      onClick={onClose}
    >
      <button type="button" aria-label="Close" className="key absolute right-6 top-6 h-11 w-11" onClick={onClose}>
        <X size={18} aria-hidden />
      </button>
      <div className="swatch-hand flex -space-x-6 sm:-space-x-8">
        {SWATCHES.map((hex, index) => (
          <button
            key={hex}
            ref={index === 0 ? first : undefined}
            type="button"
            aria-label={`Use ${hex}`}
            onClick={(event) => {
              event.stopPropagation();
              onPick(hex);
            }}
            style={{ "--i": index, backgroundColor: hex } as React.CSSProperties}
            className="flex h-36 w-20 items-end rounded-xl border border-black/20 p-2.5 font-mono text-[11px] text-white shadow-xl outline-offset-4 focus-visible:outline-2 focus-visible:outline-white sm:h-52 sm:w-32 sm:p-4 sm:text-xs"
          >
            <span className="rounded bg-black/55 px-1.5 py-0.5">{hex}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
