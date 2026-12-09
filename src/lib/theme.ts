import { useSyncExternalStore } from "react";
import { playThemeCinema, type CinemaSide } from "@/lib/themeCinema";
import { playThemeMerge } from "@/lib/themeMerge";

/** Base colour mode. 3D scenes and the `.light` CSS layer key off this only. */
export type Theme = "dark" | "light";

export interface CustomTheme {
  id: string;
  name: string;
  base: Theme;
  accent: string;
  bg: string;
}

export const THEME_PRESETS: CustomTheme[] = [
  { id: "dracula", name: "Dracula", base: "dark", accent: "#bd93f9", bg: "#282a36" },
  { id: "nord", name: "Nord", base: "dark", accent: "#88c0d0", bg: "#2e3440" },
  { id: "monokai", name: "Monokai", base: "dark", accent: "#a6e22e", bg: "#272822" },
  { id: "gruvbox", name: "Gruvbox", base: "dark", accent: "#fabd2f", bg: "#282828" },
  { id: "synthwave", name: "Synthwave", base: "dark", accent: "#ff4fd8", bg: "#1a1033" },
  { id: "matrix", name: "Matrix", base: "dark", accent: "#00ff41", bg: "#020a04" },
  { id: "solarized-light", name: "Solarized Light", base: "light", accent: "#268bd2", bg: "#fdf6e3" },
];

const STORAGE_KEY = "portfolio-theme";
const CUSTOM_KEY = "portfolio-custom-theme";
const listeners = new Set<() => void>();

let currentTheme: Theme = "dark";
let currentCustom: CustomTheme | null = null;

/* ---------------------------------- colour helpers --------------------------------- */

const HEX = /^#[0-9a-f]{6}$/i;

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/** Mix `a` toward `b` by `t` (0..1). */
export function mix(a: string, b: string, t: number): string {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  return rgbToHex([
    ra[0] + (rb[0] - ra[0]) * t,
    ra[1] + (rb[1] - ra[1]) * t,
    ra[2] + (rb[2] - ra[2]) * t,
  ]);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/* --------------------------------------- DOM --------------------------------------- */

const CUSTOM_VARS = [
  "--color-sky-200",
  "--color-sky-300",
  "--color-sky-400",
  "--color-sky-500",
  "--color-sky-600",
  "--color-accent-300",
  "--color-accent-400",
  "--theme-accent",
  "--theme-accent-ink",
  "--theme-bg",
  "--theme-bg-2",
  "--theme-panel",
  "--theme-fg",
  "--theme-glow",
];

function applyCustomToDom(custom: CustomTheme | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!custom) {
    for (const v of CUSTOM_VARS) root.style.removeProperty(v);
    root.removeAttribute("data-custom");
    return;
  }
  const isLight = custom.base === "light";
  const a = custom.accent;
  const set = (k: string, v: string) => root.style.setProperty(k, v);
  set("--color-sky-200", mix(a, "#ffffff", 0.6));
  set("--color-sky-300", isLight ? mix(a, "#000000", 0.15) : mix(a, "#ffffff", 0.35));
  set("--color-sky-400", a);
  set("--color-sky-500", mix(a, "#000000", 0.15));
  set("--color-sky-600", mix(a, "#000000", 0.3));
  set("--color-accent-300", mix(a, "#ffffff", 0.35));
  set("--color-accent-400", a);
  set("--theme-accent", a);
  set("--theme-accent-ink", mix(a, "#000000", luminance(a) > 0.35 ? 0.45 : 0.25));
  set("--theme-bg", custom.bg);
  set("--theme-bg-2", isLight ? mix(custom.bg, "#000000", 0.04) : mix(custom.bg, "#ffffff", 0.04));
  set("--theme-panel", isLight ? mix(custom.bg, "#ffffff", 0.55) : mix(custom.bg, "#000000", 0.28));
  set("--theme-fg", isLight ? "#0f172a" : "#e5e7eb");
  set("--theme-glow", `${a}${isLight ? "1f" : "26"}`);
  root.setAttribute("data-custom", custom.id);
}

function applyThemeToDom(theme: Theme, custom: CustomTheme | null = currentCustom) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;
  applyCustomToDom(custom);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const fallback = theme === "light" ? "#f4f7fb" : "#08090c";
    metaTheme.setAttribute("content", custom?.bg ?? fallback);
  }
}

/* -------------------------------------- storage ------------------------------------ */

function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "dark";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors
  }
  return "dark";
}

function sanitizeCustom(raw: unknown): CustomTheme | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<CustomTheme>;
  if (!r.accent || !r.bg || !HEX.test(r.accent) || !HEX.test(r.bg)) return null;
  return {
    id: typeof r.id === "string" && r.id ? r.id.slice(0, 32) : "custom",
    name: typeof r.name === "string" && r.name ? r.name.slice(0, 32) : "custom",
    base: r.base === "light" ? "light" : "dark",
    accent: r.accent.toLowerCase(),
    bg: r.bg.toLowerCase(),
  };
}

function readStoredCustom(): CustomTheme | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(CUSTOM_KEY);
    return saved ? sanitizeCustom(JSON.parse(saved)) : null;
  } catch {
    return null;
  }
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, currentTheme);
    if (currentCustom) window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(currentCustom));
    else window.localStorage.removeItem(CUSTOM_KEY);
  } catch {
    // ignore storage errors
  }
}

function emit() {
  for (const listener of listeners) listener();
}

/* --------------------------------------- state ------------------------------------- */

export function initTheme(): Theme {
  currentCustom = readStoredCustom();
  currentTheme = currentCustom ? currentCustom.base : readStoredTheme();
  applyThemeToDom(currentTheme);
  return currentTheme;
}

export function getTheme(): Theme {
  return currentTheme;
}

export function getCustomTheme(): CustomTheme | null {
  return currentCustom;
}

/** Plain, un-animated state change. */
function commit(next: Theme, custom: CustomTheme | null) {
  currentTheme = next;
  currentCustom = custom;
  applyThemeToDom(next, custom);
  persist();
  emit();
}

export function setTheme(next: Theme) {
  if (currentTheme === next && !currentCustom) return;
  commit(next, null);
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme === "dark" ? "light" : "dark";
  setTheme(next);
  return next;
}

export function setCustomTheme(custom: CustomTheme | null) {
  const clean = custom ? sanitizeCustom(custom) : null;
  commit(clean ? clean.base : currentTheme, clean);
}

/* ------------------------------ animated transition -------------------------------- */

/* ------------------------------ transition style ---------------------------------- */

export type ThemeFx = "merge" | "sweep";
const FX_KEY = "portfolio-theme-fx";
let currentFx: ThemeFx = "merge";
try {
  const saved = typeof window !== "undefined" ? window.localStorage.getItem(FX_KEY) : null;
  if (saved === "merge" || saved === "sweep") currentFx = saved;
} catch {
  // ignore storage errors
}
const fxListeners = new Set<() => void>();

export function setThemeFx(next: ThemeFx) {
  if (next === currentFx) return;
  currentFx = next;
  try {
    window.localStorage.setItem(FX_KEY, next);
  } catch {
    // ignore storage errors
  }
  for (const l of fxListeners) l();
}

export function useThemeFx() {
  return useSyncExternalStore(
    (l) => {
      fxListeners.add(l);
      return () => {
        fxListeners.delete(l);
      };
    },
    () => currentFx,
    () => "merge" as ThemeFx,
  );
}

const DEFAULT_COLORS: Record<Theme, { bg: string; accent: string }> = {
  dark: { bg: "#07080b", accent: "#38bdf8" },
  light: { bg: "#f4f7fb", accent: "#0284c7" },
};

function describe(mode: Theme, custom: CustomTheme | null): CinemaSide {
  return {
    mode,
    name: custom?.id ?? mode,
    bg: custom?.bg ?? DEFAULT_COLORS[mode].bg,
    accent: custom?.accent ?? DEFAULT_COLORS[mode].accent,
  };
}

/**
 * Run a theme mutation behind the cinematic "git diff" sweep (see themeCinema.ts).
 * Falls back to an instant swap when View Transitions are missing or the user
 * prefers reduced motion.
 */
function runThemeTransition(mutate: () => void, target: CustomTheme | null, targetMode: Theme) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!("startViewTransition" in document) || reduce) {
    mutate();
    return;
  }
  const from = describe(currentTheme, currentCustom);
  const to = describe(targetMode, target);
  if (currentFx === "merge") {
    playThemeMerge(mutate, from, to);
  } else {
    // Sweep left→right towards light, right→left towards dark.
    playThemeCinema(mutate, from, to, targetMode === "light");
  }
}

/* ----------------------------- terminal-style announcer ---------------------------- */

let toastMessage: { id: number; text: string } | null = null;
const toastListeners = new Set<() => void>();

function announce(text: string) {
  toastMessage = { id: (toastMessage?.id ?? 0) + 1, text };
  for (const l of toastListeners) l();
}

export function useThemeToast() {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => {
        toastListeners.delete(l);
      };
    },
    () => toastMessage,
    () => null,
  );
}

/** Toggle light/dark with the wipe + a `$ theme --set …` toast. */
export function toggleThemeAnimated() {
  const next: Theme = currentTheme === "dark" ? "light" : "dark";
  runThemeTransition(() => setTheme(next), null, next);
  announce(currentFx === "merge" ? `git merge theme/${next}` : `theme --set ${next}`);
}

export function applyPresetAnimated(custom: CustomTheme | null) {
  runThemeTransition(() => setCustomTheme(custom), custom, custom ? custom.base : currentTheme);
  announce(custom ? `theme --load ${custom.id}` : `theme --reset`);
}

/* --------------------------------- panel open state -------------------------------- */

let panelOpen = false;
const panelListeners = new Set<() => void>();

export function setThemePanelOpen(open: boolean) {
  if (panelOpen === open) return;
  panelOpen = open;
  for (const l of panelListeners) l();
}

export function useThemePanelOpen() {
  return useSyncExternalStore(
    (l) => {
      panelListeners.add(l);
      return () => {
        panelListeners.delete(l);
      };
    },
    () => panelOpen,
    () => false,
  );
}

/* ---------------------------------------- hooks ------------------------------------ */

function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getTheme);
  const customTheme = useSyncExternalStore(subscribeTheme, getCustomTheme, getCustomTheme);
  return {
    theme,
    isLight: theme === "light",
    customTheme,
    setTheme,
    toggleTheme,
  };
}
