import { useSyncExternalStore } from "react";
import { portfolioData } from "@/data/portfolioData";

/**
 * State for the IDE browser. It lives outside React because the docked IDE
 * panels are separate React roots: the terminal, the palette and the browser
 * panel all need to drive the same tabs.
 */

export type ViewMode = "auto" | "live" | "reader";
export type DeviceId = "fit" | "phone" | "tablet" | "desktop";
export type BrowserTool = "source" | "lens" | null;

export interface HistoryEntry {
  url: string;
  title: string;
}

export interface BrowserTab {
  id: number;
  entries: HistoryEntry[];
  index: number;
  /** Bumped to force a fresh load of the current entry. */
  loadKey: number;
  /** How the current entry was reached: -1 back, 1 forward, 0 anything else. */
  move?: number;
  mode: ViewMode;
  device: DeviceId;
  tool?: BrowserTool;
}

export interface Bookmark {
  url: string;
  title: string;
}

export interface BrowserState {
  tabs: BrowserTab[];
  activeId: number;
  bookmarks: Bookmark[];
  /** Shown in a large window over the page instead of inside the IDE. */
  expanded?: boolean;
}

export const START_URL = "hetul://start";
export const PLAYGROUND_URL = "hetul://playground";
const INVALID_ADDRESS = "hetul://invalid";
export const MAX_TABS = 6;
const MAX_ENTRIES = 50;
const STORAGE_KEY = "ide-browser-v1";

const projects = portfolioData.projectsSection.categories.flatMap((c) => c.projects);

/** Pages the visitor starred. The projects themselves are on the start page. */
const DEFAULT_BOOKMARKS: Bookmark[] = [];

/* ---------------------------------- addresses -------------------------------- */

export const searchUrl = (query: string) =>
  `hetul://search?q=${encodeURIComponent(query.trim())}`;

/** Turns whatever was typed into an address: a URL, an internal page or a search. */
export function resolveInput(input: string): string {
  const text = input.trim();
  if (!text) return START_URL;
  if (text === "index.html") return PLAYGROUND_URL;
  // A project's name is enough to open it.
  const named = projects.find((p) => [p.id, p.title].some((n) => n.toLowerCase() === text.toLowerCase()));
  const home = named && ((named.status === "live" && named.demo) || named.repo);
  if (home) return home;
  if (/^hetul:\/\/(start|search|history|playground)(?:\?q=.*)?$/i.test(text)) return text;
  if (text.length > 2048 || /\p{Cc}/u.test(text) || text.includes("\\")) return INVALID_ADDRESS;

  const hasScheme = /^https?:\/\//i.test(text);
  const looksLikeHost = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(text);
  if (hasScheme || looksLikeHost) {
    try {
      const url = new URL(hasScheme ? text : `https://${text}`);
      if (url.username || url.password) return INVALID_ADDRESS;
      // The portfolio is served over HTTPS, so plain HTTP could never load.
      return url.href.replace(/^http:/, "https:");
    } catch {
      return INVALID_ADDRESS;
    }
  }
  // A malformed address or a pasted credential must not become a search
  // request to every provider.
  if (/^[a-z][a-z\d+.-]*:|^\/|^[^\s/]+:[^\s/]*@/i.test(text)) return INVALID_ADDRESS;
  return searchUrl(text);
}

export function parseInternal(url: string): { page: string; query: string } | null {
  const m = /^hetul:\/\/([a-z]+)(?:\?q=(.*))?$/i.exec(url);
  if (!m) return null;
  let query = m[2] ?? "";
  try {
    query = decodeURIComponent(query);
  } catch {
    /* keep the raw text */
  }
  return { page: m[1].toLowerCase(), query };
}

export function defaultTitle(url: string): string {
  const internal = parseInternal(url);
  if (internal?.page === "search") return internal.query || "Search";
  if (internal?.page === "history") return "History";
  if (internal?.page === "playground") return "index.html";
  if (internal?.page === "invalid") return "Invalid address";
  if (internal) return "New tab";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/* ------------------------------------ store ---------------------------------- */

const entry = (url: string): HistoryEntry => ({ url, title: defaultTitle(url) });

let nextId = 1;
const createTab = (url: string): BrowserTab => ({
  id: nextId++,
  entries: [entry(url)],
  index: 0,
  loadKey: 0,
  mode: "auto",
  device: "fit",
});

function isEntry(value: HistoryEntry): boolean {
  if (typeof value?.title !== "string" || typeof value.url !== "string") return false;
  return !!parseInternal(value.url) ||
    (value.url.startsWith("https://") && resolveInput(value.url) === value.url);
}

function load(): BrowserState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null") as BrowserState | null;
    const valid =
      saved &&
      Array.isArray(saved.bookmarks) &&
      saved.bookmarks.every(isEntry) &&
      Array.isArray(saved.tabs) &&
      saved.tabs.length > 0 && saved.tabs.length <= MAX_TABS &&
      saved.tabs.some((t) => t.id === saved.activeId) &&
      saved.tabs.every((t) => Number.isSafeInteger(t.id) && Array.isArray(t.entries) &&
        t.entries.length <= MAX_ENTRIES && Number.isInteger(t.index) && t.entries[t.index] &&
        t.entries.every(isEntry));
    if (valid) {
      nextId = Math.max(...saved.tabs.map((t) => t.id)) + 1;
      return { ...saved, expanded: false };
    }
  } catch {
    /* corrupt or unavailable storage: start fresh */
  }
  const tab = createTab(START_URL);
  return { tabs: [tab], activeId: tab.id, bookmarks: DEFAULT_BOOKMARKS };
}

let state: BrowserState = load();
const listeners = new Set<() => void>();

function commit(next: BrowserState) {
  state = next;
  try {
    // Session only: browsing done here is forgotten when the tab closes.
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export const getBrowserState = () => state;

export function subscribeBrowser(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBrowserState(): BrowserState {
  return useSyncExternalStore(subscribeBrowser, getBrowserState, getBrowserState);
}

export function setExpanded(expanded: boolean) {
  if (Boolean(state.expanded) !== expanded) commit({ ...state, expanded });
}

function updateTab(id: number, fn: (tab: BrowserTab) => BrowserTab) {
  commit({ ...state, tabs: state.tabs.map((t) => (t.id === id ? fn(t) : t)) });
}

export const currentEntry = (tab: BrowserTab): HistoryEntry => tab.entries[tab.index];

/** Opens an address or search in a tab (the active one by default). */
export function navigate(input: string, tabId = state.activeId) {
  const url = resolveInput(input);
  updateTab(tabId, (t) => {
    if (currentEntry(t).url === url) return { ...t, move: 0, loadKey: t.loadKey + 1 };
    const entries = [...t.entries.slice(0, t.index + 1), entry(url)].slice(-MAX_ENTRIES);
    return { ...t, entries, index: entries.length - 1, mode: "auto", move: 0, loadKey: t.loadKey + 1 };
  });
}

export function go(tabId: number, delta: number) {
  updateTab(tabId, (t) => {
    const index = t.index + delta;
    if (!t.entries[index]) return t;
    return { ...t, index, mode: "auto", move: Math.sign(delta), loadKey: t.loadKey + 1 };
  });
}

export const reload = (tabId: number) =>
  updateTab(tabId, (t) => ({ ...t, move: 0, loadKey: t.loadKey + 1 }));

/** Follows the streamed page: redirects replace the entry, clicked links add one. */
export function syncLocation(tabId: number, url: string, title: string, replace: boolean) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || parseInternal(currentEntry(tab).url)) return;
  const same = currentEntry(tab).url === url;
  const next = { url, title: title || (same ? currentEntry(tab).title : defaultTitle(url)) };
  if (same && next.title === currentEntry(tab).title) return;
  updateTab(tabId, (t) => {
    const entries =
      same || replace
        ? t.entries.map((e, i) => (i === t.index ? next : e))
        : [...t.entries.slice(0, t.index + 1), next].slice(-MAX_ENTRIES);
    return { ...t, entries, index: same || replace ? t.index : entries.length - 1 };
  });
}

export const setMode = (tabId: number, mode: ViewMode) =>
  updateTab(tabId, (t) => ({ ...t, mode }));

export const setDevice = (tabId: number, device: DeviceId) =>
  // Reloaded, because sites pick a phone or desktop layout while loading.
  updateTab(tabId, (t) => ({ ...t, device, move: 0, loadKey: t.loadKey + 1 }));

export const setPlaygroundTool = (id: number, tool: BrowserTool) =>
  updateTab(id, (tab) => ({ ...tab, tool }));

/** The explorer, terminal and palette all target one working copy. */
export function openPlayground(tool: BrowserTool = null) {
  const existing = state.tabs.find((tab) => currentEntry(tab).url === PLAYGROUND_URL);
  if (existing) selectTab(existing.id);
  else openInBrowser(PLAYGROUND_URL);
  setPlaygroundTool(state.activeId, tool);
}

/** Records a page's real title. Ignored if the tab has since moved on. */
export function setTitle(tabId: number, url: string, title: string) {
  const tab = state.tabs.find((t) => t.id === tabId);
  if (!tab || currentEntry(tab).url !== url || currentEntry(tab).title === title) return;
  updateTab(tabId, (t) => ({
    ...t,
    entries: t.entries.map((e, i) => (i === t.index ? { ...e, title } : e)),
  }));
}

export function openTab(input: string = START_URL) {
  if (state.tabs.length >= MAX_TABS) {
    navigate(input);
    return;
  }
  const tab = createTab(resolveInput(input));
  commit({ ...state, tabs: [...state.tabs, tab], activeId: tab.id });
}

export function closeTab(id: number) {
  const at = state.tabs.findIndex((t) => t.id === id);
  if (at < 0) return;
  const tabs = state.tabs.filter((t) => t.id !== id);
  if (tabs.length === 0) tabs.push(createTab(START_URL));
  const activeId =
    state.activeId === id ? tabs[Math.min(at, tabs.length - 1)].id : state.activeId;
  commit({ ...state, tabs, activeId });
}

export const selectTab = (id: number) => commit({ ...state, activeId: id });

export function toggleBookmark(url: string, title: string) {
  const exists = state.bookmarks.some((b) => b.url === url);
  commit({
    ...state,
    bookmarks: exists
      ? state.bookmarks.filter((b) => b.url !== url)
      : [...state.bookmarks, { url, title }],
  });
}

/** Opens a page from outside the browser, reusing an idle start tab. */
export function openInBrowser(input: string) {
  const active = state.tabs.find((t) => t.id === state.activeId);
  if (active && currentEntry(active).url === START_URL) navigate(input, active.id);
  else openTab(input);
}
