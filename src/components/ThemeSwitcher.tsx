import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Palette, RotateCcw } from "lucide-react";
import {
  THEME_PRESETS,
  applyPresetAnimated,
  setCustomTheme,
  setThemeFx,
  setThemePanelOpen,
  toggleThemeAnimated,
  useTheme,
  useThemeFx,
  useThemePanelOpen,
  useThemeToast,
  type CustomTheme,
  type Theme,
} from "@/lib/theme";

/* ------------------------------------------------------------------------------------ */
/* Sun <-> moon morph                                                                   */
/* ------------------------------------------------------------------------------------ */

function SunMoonIcon({ isLight, size }: { isLight: boolean; size: number }) {
  const maskId = useId();
  const ease = "transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms ease";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{
        color: isLight ? "#d97706" : "#fcd34d",
        transform: isLight ? "rotate(90deg)" : "rotate(0deg)",
        transition: "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), color 400ms ease",
      }}
    >
      <mask id={maskId}>
        <rect x="0" y="0" width="24" height="24" fill="#fff" />
        <circle
          cx="12"
          cy="12"
          r="7"
          fill="#000"
          style={{ transform: isLight ? "translate(14px,-14px)" : "translate(5px,-6px)", transition: ease }}
        />
      </mask>
      <circle
        cx="12"
        cy="12"
        r={isLight ? 5 : 8}
        fill="currentColor"
        mask={`url(#${maskId})`}
        style={{ transition: "r 500ms ease" }}
      />
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        style={{
          transformOrigin: "12px 12px",
          transform: isLight ? "scale(1) rotate(0deg)" : "scale(0.2) rotate(-90deg)",
          opacity: isLight ? 1 : 0,
          transition: ease,
        }}
      >
        <path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Header controls                                                                      */
/* ------------------------------------------------------------------------------------ */

interface ThemeControlsProps {
  /** "md" = desktop navbar, "lg" = mobile navbar, "sm" = IDE title bar */
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZES = {
  sm: { box: "h-7 w-7", icon: 14 },
  md: { box: "h-9 w-9", icon: 17 },
  lg: { box: "h-9 w-9", icon: 19 },
} as const;

export function ThemeControls({ size = "md", className = "" }: ThemeControlsProps) {
  const { isLight, customTheme } = useTheme();
  const open = useThemePanelOpen();
  const s = SIZES[size];
  const label = isLight ? "Switch to dark theme" : "Switch to light theme";
  const btn = `relative inline-flex ${s.box} items-center justify-center rounded-md border border-white/10 bg-white/4 text-slate-300 transition hover:border-sky-400/35 hover:bg-white/8 hover:text-white active:scale-90`;

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={() => toggleThemeAnimated()}
        aria-label={label}
        aria-pressed={isLight}
        title={`${label}  ·  git checkout theme/${isLight ? "dark" : "light"}`}
        className={btn}
      >
        <SunMoonIcon isLight={isLight} size={s.icon} />
      </button>
      <button
        type="button"
        onClick={() => setThemePanelOpen(!open)}
        aria-label="Customize theme"
        aria-expanded={open}
        title="Customize theme  ·  theme.json"
        className={btn}
      >
        <Palette size={s.icon - 3} />
        {customTheme && (
          <span
            className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full ring-2 ring-[#07080b]"
            style={{ background: customTheme.accent }}
          />
        )}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */
/* Terminal toast                                                                       */
/* ------------------------------------------------------------------------------------ */

function ThemeToast() {
  const toast = useThemeToast();
  const [dismissedId, setDismissedId] = useState<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setDismissedId(toast.id), 2000);
    return () => window.clearTimeout(t);
  }, [toast]);

  return (
    <AnimatePresence>
      {toast && dismissedId !== toast.id && (
        <motion.div
          key={toast.id}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="pointer-events-none fixed bottom-6 left-1/2 z-[120] -translate-x-1/2 rounded-lg border border-white/10 bg-[#0b0f17]/98 px-4 py-2.5 font-mono text-xs text-slate-300 shadow-2xl"
        >
          <span className="text-emerald-400">❯</span>{" "}
          <span
            className="inline-block overflow-hidden whitespace-nowrap align-bottom text-white"
            style={{
              width: `${toast.text.length}ch`,
              animation: `theme-type ${Math.min(toast.text.length * 28, 700)}ms steps(${toast.text.length}) both`,
            }}
          >
            {toast.text}
          </span>{" "}
          <span className="text-emerald-400" style={{ animation: "theme-check 0s 0.75s both" }}>
            ✓
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------------------------ */
/* theme.json panel                                                                     */
/* ------------------------------------------------------------------------------------ */

const DEFAULTS: Record<Theme, { accent: string; bg: string }> = {
  dark: { accent: "#38bdf8", bg: "#07080b" },
  light: { accent: "#0284c7", bg: "#f4f7fb" },
};

function ThemePanel() {
  const open = useThemePanelOpen();
  const { theme, customTheme } = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const fx = useThemeFx();

  // Live values shown in the editor: the active custom theme, or the current built-in.
  const live: CustomTheme = customTheme ?? {
    id: "custom",
    name: "custom",
    base: theme,
    ...DEFAULTS[theme],
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setThemePanelOpen(false);
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target) || target.closest('[aria-label="Customize theme"]')) return;
      setThemePanelOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const edit = (patch: Partial<CustomTheme>) =>
    setCustomTheme({ ...live, id: "custom", name: "custom", ...patch });

  const json = JSON.stringify(
    { name: live.name, base: live.base, accent: live.accent, background: live.bg },
    null,
    2,
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="dialog"
          aria-label="Theme settings"
          initial={{ opacity: 0, y: -10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          className="fixed right-3 top-16 z-[110] w-[min(21rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-white/10 bg-[#0b0f17]/98 text-slate-300 shadow-2xl backdrop-blur"
        >
          <div className="flex items-center justify-between border-b border-white/8 bg-[#080b11]/98 px-3 py-2 font-mono text-[11px]">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-300" />
              <span className="text-white">theme.json</span>
            </span>
            <button
              type="button"
              onClick={() => setThemePanelOpen(false)}
              aria-label="Close theme settings"
              className="text-slate-500 transition hover:text-white"
            >
              esc
            </button>
          </div>

          <div className="space-y-4 p-3">
            <div>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                presets
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: "dark", name: "Default Dark", base: "dark", accent: "#38bdf8", bg: "#07080b" },
                  { id: "light", name: "Default Light", base: "light", accent: "#0284c7", bg: "#f4f7fb" },
                  ...THEME_PRESETS,
                ].map((p) => {
                  const builtin = p.id === "dark" || p.id === "light";
                  const active = builtin ? !customTheme && theme === p.id : customTheme?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPresetAnimated(builtin ? null : (p as CustomTheme))}
                      aria-pressed={active}
                      className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left font-mono text-[11px] transition ${
                        active
                          ? "border-sky-400/50 bg-sky-400/10 text-white"
                          : "border-white/10 bg-white/4 text-slate-400 hover:border-white/20 hover:text-white"
                      }`}
                    >
                      <span
                        className="relative h-4 w-4 shrink-0 overflow-hidden rounded-full border border-white/20"
                        style={{ background: p.bg }}
                      >
                        <span
                          className="absolute bottom-0 right-0 h-2 w-2 rounded-tl-full"
                          style={{ background: p.accent }}
                        />
                      </span>
                      <span className="truncate">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                custom
              </p>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Base mode">
                  {(["dark", "light"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        edit({
                          base: m,
                          // Swap to a sensible background if still on the old base's default.
                          bg: live.bg === DEFAULTS[live.base].bg ? DEFAULTS[m].bg : live.bg,
                        })
                      }
                      aria-pressed={live.base === m}
                      className={`rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                        live.base === m
                          ? "border-sky-400/50 bg-sky-400/10 text-white"
                          : "border-white/10 bg-white/4 text-slate-400 hover:text-white"
                      }`}
                    >
                      base: {m}
                    </button>
                  ))}
                </div>
                {(
                  [
                    ["accent", "accent"],
                    ["bg", "background"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-white/4 px-2 py-1.5 font-mono text-[11px]"
                  >
                    <span className="text-slate-400">{label}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-slate-300">{live[key]}</span>
                      <input
                        type="color"
                        value={live[key]}
                        onChange={(e) => edit({ [key]: e.target.value })}
                        aria-label={`${label} colour`}
                        className="h-5 w-7 cursor-pointer rounded border border-white/15 bg-transparent p-0"
                      />
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                transition
              </p>
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Transition style">
                {(
                  [
                    ["merge", "git merge"],
                    ["sweep", "diff sweep"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemeFx(id)}
                    aria-pressed={fx === id}
                    className={`rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                      fx === id
                        ? "border-sky-400/50 bg-sky-400/10 text-white"
                        : "border-white/10 bg-white/4 text-slate-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <pre className="overflow-x-auto rounded-md border border-white/8 bg-[#07090f]/90 p-2.5 font-mono text-[11px] leading-relaxed text-slate-300">
              {json}
            </pre>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={copy}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2 py-1.5 font-mono text-[11px] text-slate-300 transition hover:border-sky-400/35 hover:text-white"
              >
                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copied ? "copied" : "copy json"}
              </button>
              <button
                type="button"
                onClick={() => applyPresetAnimated(null)}
                disabled={!customTheme}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/4 px-2 py-1.5 font-mono text-[11px] text-slate-300 transition hover:border-sky-400/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw size={12} />
                reset
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Mount once near the app root. */
export function ThemeLayer() {
  return (
    <>
      <ThemePanel />
      <ThemeToast />
    </>
  );
}
