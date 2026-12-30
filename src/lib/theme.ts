import { useSyncExternalStore } from "react";
import { playThemeCinema, type CinemaSide } from "@/lib/themeCinema";
import { playThemeFade, prefersLightFx } from "@/lib/themeFade";
import { playThemeMerge } from "@/lib/themeMerge";
import { playCrt, playGlitch, playMatrix, playWarp } from "@/lib/themeFx";

/** Base colour mode. 3D scenes and the `.light` CSS layer key off this only. */
export type Theme = "dark" | "light";

export interface CustomTheme {
  id: string;
  name: string;
  base: Theme;
  accent: string;
  bg: string;
}

const P = (
  id: string,
  name: string,
  base: Theme,
  accent: string,
  bg: string,
): CustomTheme => ({ id, name, base, accent, bg });

export const THEME_PRESETS: CustomTheme[] = [
  // dark
  P("dracula", "Dracula", "dark", "#bd93f9", "#282a36"),
  P("nord", "Nord", "dark", "#88c0d0", "#2e3440"),
  P("monokai", "Monokai", "dark", "#a6e22e", "#272822"),
  P("gruvbox", "Gruvbox", "dark", "#fabd2f", "#282828"),
  P("synthwave", "Synthwave", "dark", "#ff4fd8", "#1a1033"),
  P("matrix", "Matrix", "dark", "#00ff41", "#020a04"),
  P("tokyo-night", "Tokyo Night", "dark", "#7aa2f7", "#1a1b26"),
  P("catppuccin-mocha", "Catppuccin Mocha", "dark", "#cba6f7", "#1e1e2e"),
  P("rose-pine", "Rosé Pine", "dark", "#ebbcba", "#191724"),
  P("one-dark", "One Dark", "dark", "#61afef", "#282c34"),
  P("github-dark", "GitHub Dark", "dark", "#58a6ff", "#0d1117"),
  P("ayu-mirage", "Ayu Mirage", "dark", "#ffcc66", "#1f2430"),
  P("cyberpunk", "Cyberpunk", "dark", "#fcee09", "#0b0614"),
  P("everforest", "Everforest", "dark", "#a7c080", "#2d353b"),
  P("kanagawa", "Kanagawa", "dark", "#e6c384", "#1f1f28"),
  P("material-ocean", "Material Ocean", "dark", "#82aaff", "#0f111a"),
  P("night-owl", "Night Owl", "dark", "#7fdbca", "#011627"),
  P("palenight", "Palenight", "dark", "#c792ea", "#292d3e"),
  P("vampire", "Vampire", "dark", "#ff3b5c", "#0e0a0d"),
  P("oled", "OLED Black", "dark", "#22d3ee", "#000000"),
  P("sunset", "Sunset", "dark", "#fb923c", "#1c1210"),
  P("aurora", "Aurora", "dark", "#34d399", "#06141a"),
  // light
  P("solarized-light", "Solarized Light", "light", "#268bd2", "#fdf6e3"),
  P("catppuccin-latte", "Catppuccin Latte", "light", "#8839ef", "#eff1f5"),
  P("github-light", "GitHub Light", "light", "#0969da", "#f6f8fa"),
  P("rose-pine-dawn", "Rosé Pine Dawn", "light", "#d7827e", "#faf4ed"),
  P("paper", "Paper", "light", "#b45309", "#f5efe3"),
  P("mint", "Mint", "light", "#059669", "#eefaf3"),
  P("sakura", "Sakura", "light", "#db2777", "#fdf2f6"),
  P("lavender", "Lavender", "light", "#7c3aed", "#f4f1fb"),
];

/** Quick-pick swatches for the custom editor. */
export const ACCENT_SWATCHES = [
  "#38bdf8", "#22d3ee", "#34d399", "#a3e635", "#facc15", "#fb923c",
  "#f87171", "#fb7185", "#f472b6", "#c084fc", "#818cf8", "#60a5fa",
];
export const BG_SWATCHES_DARK = ["#000000", "#0b0e14", "#0d1117", "#1a1b26", "#282a36", "#2e3440", "#1e1e2e", "#1a1033"];
export const BG_SWATCHES_LIGHT = ["#ffffff", "#edf1f6", "#f6f8fa", "#eff1f5", "#faf4ed", "#fdf6e3", "#eefaf3", "#fdf2f6"];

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
    const fallback = theme === "light" ? "#edf1f6" : "#0b0e14";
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

export type ThemeFx = "merge" | "sweep" | "crt" | "glitch" | "warp" | "matrix" | "shuffle";

export const THEME_FX_LIST: { id: ThemeFx; label: string }[] = [
  { id: "merge", label: "git merge" },
  { id: "sweep", label: "diff sweep" },
  { id: "crt", label: "crt reboot" },
  { id: "glitch", label: "glitch" },
  { id: "warp", label: "hyperspace" },
  { id: "matrix", label: "matrix rain" },
  { id: "shuffle", label: "shuffle" },
];

const FX_KEY = "portfolio-theme-fx";
let currentFx: ThemeFx = "merge";
try {
  const saved = typeof window !== "undefined" ? window.localStorage.getItem(FX_KEY) : null;
  if (THEME_FX_LIST.some((f) => f.id === saved)) currentFx = saved as ThemeFx;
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
  dark: { bg: "#0b0e14", accent: "#38bdf8" },
  light: { bg: "#edf1f6", accent: "#0284c7" },
};

const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";

function describe(mode: Theme, custom: CustomTheme | null): CinemaSide {
  return {
    mode,
    name: custom ? slug(custom.name) : mode,
    bg: custom?.bg ?? DEFAULT_COLORS[mode].bg,
    accent: custom?.accent ?? DEFAULT_COLORS[mode].accent,
  };
}

const SHUFFLE_POOL: Exclude<ThemeFx, "shuffle">[] = ["merge", "sweep", "crt", "glitch", "warp", "matrix"];

const FX_MESSAGE: Record<Exclude<ThemeFx, "shuffle">, (t: string) => string> = {
  merge: (t) => `git merge theme/${t}`,
  sweep: (t) => `theme --set ${t}`,
  crt: (t) => `sudo reboot --theme ${t}`,
  glitch: (t) => `fsck theme --repair ${t}`,
  warp: (t) => `theme --jump ${t}`,
  matrix: (t) => `theme --load ${t}`,
};

/**
 * Run a theme mutation behind the chosen transition (see themeMerge / themeCinema /
 * themeFx). Falls back to an instant swap when View Transitions are missing or the
 * user prefers reduced motion. Also announces the change in the terminal toast.
 */
function runThemeTransition(mutate: () => void, target: CustomTheme | null, targetMode: Theme) {
  const fx = currentFx === "shuffle" ? SHUFFLE_POOL[Math.floor(Math.random() * SHUFFLE_POOL.length)] : currentFx;
  const from = describe(currentTheme, currentCustom);
  const to = describe(targetMode, target);
  announce(FX_MESSAGE[fx](to.name));

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A second overlay with the same view-transition-name would abort the running
  // transition, so apply instantly while another effect is still playing.
  const playing = !!document.querySelector('[style*="view-transition-name: theme-fx"]');
  if (!("startViewTransition" in document) || reduce || playing) {
    mutate();
    return;
  }
  if (prefersLightFx()) {
    playThemeFade(mutate, to);
    return;
  }
  switch (fx) {
    case "merge":
      playThemeMerge(mutate, from, to);
      break;
    case "crt":
      playCrt(mutate, from, to);
      break;
    case "glitch":
      playGlitch(mutate, from, to);
      break;
    case "warp":
      playWarp(mutate, from, to);
      break;
    case "matrix":
      playMatrix(mutate, from, to);
      break;
    default:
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
}

/** Switch to a built-in (non-custom) light or dark theme with the chosen transition. */
export function applyModeAnimated(mode: Theme) {
  runThemeTransition(() => setTheme(mode), null, mode);
}

export function applyPresetAnimated(custom: CustomTheme | null) {
  runThemeTransition(() => setCustomTheme(custom), custom, custom ? custom.base : currentTheme);
}

/* ---------------------------------- saved palettes --------------------------------- */

const SAVED_KEY = "portfolio-saved-themes";
const MAX_SAVED = 12;

function readSaved(): CustomTheme[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.map(sanitizeCustom).filter((t): t is CustomTheme => !!t).slice(0, MAX_SAVED);
  } catch {
    return [];
  }
}

let savedThemes: CustomTheme[] = readSaved();
const savedListeners = new Set<() => void>();

function commitSaved(next: CustomTheme[]) {
  savedThemes = next;
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  for (const l of savedListeners) l();
}

export function useSavedThemes() {
  return useSyncExternalStore(
    (l) => {
      savedListeners.add(l);
      return () => {
        savedListeners.delete(l);
      };
    },
    () => savedThemes,
    () => savedThemes,
  );
}

/** Save a palette under a name. Returns the stored theme (or null if invalid / full). */
export function savePalette(theme: CustomTheme, name: string): CustomTheme | null {
  const clean = name.trim().slice(0, 24) || "my palette";
  const entry = sanitizeCustom({ ...theme, name: clean, id: `user-${slug(clean)}` });
  if (!entry) return null;
  const rest = savedThemes.filter((t) => t.id !== entry.id);
  if (rest.length >= MAX_SAVED) return null;
  commitSaved([...rest, entry]);
  return entry;
}

export function deleteSavedPalette(id: string) {
  commitSaved(savedThemes.filter((t) => t.id !== id));
}

/** Parse a pasted `{ name, base, accent, background }` JSON blob. */
export function parseThemeJson(text: string): CustomTheme | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    return sanitizeCustom({
      id: "custom",
      name: raw.name,
      base: raw.base,
      accent: raw.accent,
      bg: raw.background ?? raw.bg,
    });
  } catch {
    return null;
  }
}

/** A pleasant random palette: random hue, matching tinted background. */
export function randomPalette(base: Theme): CustomTheme {
  const hue = Math.floor(Math.random() * 360);
  const hsl = (h: number, sat: number, l: number) => {
    const a = (sat / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(255 * c).toString(16).padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };
  const accentHue = (hue + (Math.random() < 0.5 ? 0 : 150 + Math.floor(Math.random() * 60))) % 360;
  return {
    id: "custom",
    name: "random",
    base,
    accent: hsl(accentHue, 85, base === "dark" ? 66 : 42),
    bg: base === "dark" ? hsl(hue, 32, 8 + Math.floor(Math.random() * 6)) : hsl(hue, 45, 95),
  };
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
