import { useCallback, useRef, useState } from "react";
import {
  IDE_MAX_H,
  IDE_MIN_H,
  IDE_MIN_W,
  resetIdeSize,
  resolveIdeSize,
  setIdeSize,
  useIdeSize,
} from "@/lib/ideSize";

type Corner = "tl" | "tr" | "bl" | "br";

const CORNERS: { id: Corner; sx: -1 | 1; sy: -1 | 1; cls: string; cursor: string }[] = [
  { id: "tl", sx: -1, sy: -1, cls: "-left-2 -top-2", cursor: "nwse-resize" },
  { id: "tr", sx: 1, sy: -1, cls: "-right-2 -top-2", cursor: "nesw-resize" },
  { id: "bl", sx: -1, sy: 1, cls: "-bottom-2 -left-2", cursor: "nesw-resize" },
  { id: "br", sx: 1, sy: 1, cls: "-bottom-2 -right-2", cursor: "nwse-resize" },
];

/**
 * Four corner brackets that double as resize handles for the docked IDE.
 * Width resizes symmetrically around the centre (so the IDE stays centred);
 * height grows/shrinks the slot. Double-click any handle to reset.
 */
export function IdeResizeHandles() {
  const size = useIdeSize();
  const [active, setActive] = useState<Corner | null>(null);
  const start = useRef<{
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, c: (typeof CORNERS)[number]) => {
      e.preventDefault();
      e.stopPropagation();
      const target = e.currentTarget;
      target.setPointerCapture(e.pointerId);
      const cur = resolveIdeSize(size, window.innerWidth, window.innerHeight);
      start.current = { x: e.clientX, y: e.clientY, w: cur.w, h: cur.h };
      setActive(c.id);
      document.body.style.userSelect = "none";
      document.body.style.cursor = c.cursor;
    },
    [size],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, c: (typeof CORNERS)[number]) => {
      const s = start.current;
      if (!s || active !== c.id) return;
      const maxW = Math.max(IDE_MIN_W, window.innerWidth - 32);
      const w = Math.round(
        Math.min(maxW, Math.max(IDE_MIN_W, s.w + (e.clientX - s.x) * c.sx * 2)),
      );
      const h = Math.round(
        Math.min(IDE_MAX_H, Math.max(IDE_MIN_H, s.h + (e.clientY - s.y) * c.sy)),
      );
      setIdeSize({ w, h });
    },
    [active],
  );

  const end = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    start.current = null;
    setActive(null);
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  }, []);

  return (
    <>
      {CORNERS.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-label="Resize IDE (double-click to reset)"
          title="Drag to resize · double-click to reset"
          onPointerDown={(e) => onPointerDown(e, c)}
          onPointerMove={(e) => onPointerMove(e, c)}
          onPointerUp={end}
          onPointerCancel={end}
          onDoubleClick={resetIdeSize}
          style={{ cursor: c.cursor, touchAction: "none" }}
          className={`group pointer-events-auto absolute z-[70] h-8 w-8 ${c.cls}`}
        >
          <span
            className={`absolute h-[3px] w-5 rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)] transition-all group-hover:w-7 ${
              active === c.id ? "w-7 bg-sky-200" : ""
            } ${c.sy < 0 ? "top-2" : "bottom-2"} ${c.sx < 0 ? "left-2" : "right-2"}`}
          />
          <span
            className={`absolute h-5 w-[3px] rounded-full bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.9)] transition-all group-hover:h-7 ${
              active === c.id ? "h-7 bg-sky-200" : ""
            } ${c.sy < 0 ? "top-2" : "bottom-2"} ${c.sx < 0 ? "left-2" : "right-2"}`}
          />
        </button>
      ))}
    </>
  );
}
