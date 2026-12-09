import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * User-controlled IDE size (set by dragging the corner brackets). `null` means
 * "use the responsive default". Shared by the layout slot in page.tsx and the
 * 3D panels in SpatialIDE so both always agree on dimensions.
 */
export interface IdeSize {
  w: number | null;
  h: number | null;
}

export const IDE_MIN_W = 680;
export const IDE_MIN_H = 440;
export const IDE_MAX_H = 1200;

const STORAGE_KEY = "ide-size-v1";

function load(): IdeSize {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as IdeSize;
      return {
        w: typeof p.w === "number" ? p.w : null,
        h: typeof p.h === "number" ? p.h : null,
      };
    }
  } catch {
    /* ignore */
  }
  return { w: null, h: null };
}

let current: IdeSize = typeof window === "undefined" ? { w: null, h: null } : load();
const listeners = new Set<() => void>();

export function setIdeSize(next: IdeSize) {
  current = next;
  try {
    if (next.w === null && next.h === null) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  // Ask the 3D runtime to re-measure the slot.
  window.dispatchEvent(new Event("runtime:anchor-mount"));
}

export function resetIdeSize() {
  setIdeSize({ w: null, h: null });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useIdeSize(): IdeSize {
  return useSyncExternalStore(subscribe, () => current, () => current);
}

/** Resolve final pixel size from the user override + viewport defaults. */
export function resolveIdeSize(size: IdeSize, vw: number, vh: number) {
  const defW = Math.min(1232, Math.max(IDE_MIN_W, vw - 48));
  const defH = Math.min(640, Math.max(480, vh - 260));
  const maxW = Math.max(IDE_MIN_W, vw - 32);
  const w = size.w === null ? defW : Math.min(maxW, Math.max(IDE_MIN_W, size.w));
  const h =
    size.h === null ? defH : Math.min(IDE_MAX_H, Math.max(IDE_MIN_H, size.h));
  return { w, h, defW, defH, maxW };
}

/** Current viewport size, updated on resize. */
export function useViewportSize() {
  const read = () => ({
    vw: typeof window === "undefined" ? 1280 : window.innerWidth,
    vh: typeof window === "undefined" ? 900 : window.innerHeight,
  });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}
