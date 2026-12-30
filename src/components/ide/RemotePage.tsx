import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Loader2, ShieldCheck, X } from "lucide-react";
import { currentEntry, go, reload, type BrowserTab } from "@/lib/ide/browserStore";
import {
  connect,
  dismissRefusal,
  hide,
  lastFrame,
  onFrame,
  send,
  show,
  useRemoteBrowser,
  type Viewport,
} from "@/lib/ide/remoteBrowser";

/** Desktop sites are laid out at least this wide, then scaled to the panel. */
const MIN_DESKTOP = 1180;
const PRESETS = { phone: 390, tablet: 820, desktop: 1280 } as const;

const modifiersOf = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) =>
  (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);

const BUTTONS = ["left", "middle", "right"] as const;

/** A page running in real Chromium: a picture going out, input coming back. */
export function RemotePage({ tab }: { tab: BrowserTab }) {
  const { url, title } = currentEntry(tab);
  const remote = useRemoteBrowser();
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0, onScreen: true });
  const [focused, setFocused] = useState(false);
  const [painted, setPainted] = useState(() => Boolean(lastFrame(tab.id)));
  const moveRef = useRef(0);
  const touchRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const preset = tab.device === "fit" ? null : PRESETS[tab.device];

  const layout = useMemo(() => {
    if (!box.w || !box.h) return null;
    const width = preset ?? (box.w < 640 ? box.w : Math.max(box.w, MIN_DESKTOP));
    const zoom = Math.min(1, box.w / width);
    const viewport: Viewport = {
      width: Math.round(width),
      height: Math.round(box.h / zoom),
      scale: Math.min(2, Math.max(1, window.devicePixelRatio * zoom)),
      mobile: width < 640,
    };
    return { viewport, w: width * zoom, h: box.h };
  }, [box.h, box.w, preset]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    let timer = 0;
    const measure = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => setBox((b) => ({ ...b, w: el.clientWidth, h: el.clientHeight })),
        120,
      );
    });
    // Nothing is streamed while the page is scrolled away or behind another file.
    const watch = new IntersectionObserver(([entry]) =>
      setBox((b) => (b.onScreen === entry.isIntersecting ? b : { ...b, onScreen: entry.isIntersecting })),
    );
    measure.observe(el);
    watch.observe(el);
    return () => {
      window.clearTimeout(timer);
      measure.disconnect();
      watch.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!layout || !box.onScreen) {
      hide();
      return;
    }
    // Redirects update the address without a new load, so `loadKey` decides.
    show({ tab: tab.id, url, loadKey: tab.loadKey, delta: tab.move ?? 0, viewport: layout.viewport });
  }, [box.onScreen, layout, remote.status, tab.id, tab.loadKey, tab.move, url]);
  useEffect(() => hide, []);

  useEffect(() => {
    const paint = (id: number, frame: ImageBitmap) => {
      const canvas = canvasRef.current;
      if (id !== tab.id || !canvas) return;
      if (canvas.width !== frame.width) canvas.width = frame.width;
      if (canvas.height !== frame.height) canvas.height = frame.height;
      canvas.getContext("2d")?.drawImage(frame, 0, 0);
      setPainted(true);
    };
    const last = lastFrame(tab.id);
    if (last) paint(tab.id, last);
    return onFrame(paint);
  }, [tab.id]);

  // Typing works as soon as a page opens, unless the visitor is busy elsewhere.
  useEffect(() => {
    if (document.activeElement === document.body) inputRef.current?.focus({ preventScroll: true });
  }, [tab.loadKey]);

  // The wheel scrolls the page only once it is in use, so scrolling past the
  // IDE never gets stuck in it.
  useEffect(() => {
    const el = inputRef.current;
    if (!el || !focused || !layout) return;
    let dx = 0;
    let dy = 0;
    let raf = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? layout.viewport.height : 1;
      dx += e.deltaX * unit;
      dy += e.deltaY * unit;
      const ratio = layout.viewport.width / el.clientWidth;
      const at = { x: e.offsetX * ratio, y: e.offsetY * ratio, modifiers: modifiersOf(e) };
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        send({ type: "wheel", ...at, dx, dy });
        dx = dy = 0;
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("wheel", onWheel);
    };
  }, [focused, layout]);

  // offsetX/Y stay correct inside the 3D-transformed panel; client rects do not.
  const point = (e: { nativeEvent: MouseEvent; currentTarget: HTMLElement }) => {
    const ratio = (layout?.viewport.width ?? 1) / (e.currentTarget.clientWidth || 1);
    return { x: e.nativeEvent.offsetX * ratio, y: e.nativeEvent.offsetY * ratio };
  };
  const click = (at: { x: number; y: number }) => {
    const base = { type: "mouse", ...at, button: "left", clicks: 1, modifiers: 0 } as const;
    send({ ...base, kind: "mousePressed", buttons: 1 });
    send({ ...base, kind: "mouseReleased", buttons: 0 });
  };

  const onPointer = (e: React.PointerEvent<HTMLTextAreaElement>) => {
    const kind = e.type === "pointerdown" ? "mousePressed" : "mouseReleased";
    e.stopPropagation();
    if (e.pointerType === "touch") {
      if (kind === "mousePressed") touchRef.current = { x: e.clientX, y: e.clientY, moved: false };
      else {
        if (touchRef.current && !touchRef.current.moved) click(point(e));
        touchRef.current = null;
      }
      return;
    }
    if (kind === "mousePressed") {
      e.preventDefault();
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    send({
      type: "mouse",
      kind,
      ...point(e),
      button: BUTTONS[e.button] ?? "none",
      buttons: e.buttons,
      clicks: clickCount(e),
      modifiers: modifiersOf(e),
    });
  };

  const clicksRef = useRef({ at: 0, x: 0, y: 0, count: 1 });
  function clickCount(e: React.PointerEvent) {
    const last = clicksRef.current;
    if (e.type === "pointerdown") {
      const again =
        e.timeStamp - last.at < 450 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 5;
      clicksRef.current = {
        at: e.timeStamp,
        x: e.clientX,
        y: e.clientY,
        count: again ? (last.count % 3) + 1 : 1,
      };
    }
    return clicksRef.current.count;
  }

  const onPointerMove = (e: React.PointerEvent<HTMLTextAreaElement>) => {
    const touch = touchRef.current;
    if (e.pointerType === "touch") {
      if (!touch || !focused) return;
      const dx = touch.x - e.clientX;
      const dy = touch.y - e.clientY;
      if (!touch.moved && Math.hypot(dx, dy) < 6) return;
      touchRef.current = { x: e.clientX, y: e.clientY, moved: true };
      send({ type: "wheel", ...point(e), dx, dy, modifiers: 0 });
      return;
    }
    const at = point(e);
    const { buttons } = e;
    const modifiers = modifiersOf(e);
    cancelAnimationFrame(moveRef.current);
    moveRef.current = requestAnimationFrame(() =>
      send({
        type: "mouse",
        kind: "mouseMoved",
        ...at,
        button: buttons & 1 ? "left" : "none",
        buttons,
        clicks: 0,
        modifiers,
      }),
    );
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Site shortcuts such as Ctrl+K must not fire while typing in a page.
    e.stopPropagation();
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const down = e.type === "keydown";
    const command = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (command && key === "v") return; // arrives as a paste event
    if (command && /^[rtnwl]$/.test(key)) return; // belongs to the real browser
    if (/^f\d+$/.test(key)) return;
    if (down && e.altKey && (key === "arrowleft" || key === "arrowright")) {
      e.preventDefault();
      go(tab.id, key === "arrowleft" ? -1 : 1);
      return;
    }
    e.preventDefault();
    if (down && command && (key === "c" || key === "x")) send({ type: "copy" });
    const text = command || e.altKey ? "" : e.key.length === 1 ? e.key : e.key === "Enter" ? "\r" : "";
    send({
      type: "key",
      kind: down ? (text ? "keyDown" : "rawKeyDown") : "keyUp",
      key: e.key,
      code: e.code,
      keyCode: e.keyCode,
      ...(text ? { text } : {}),
      modifiers: modifiersOf(e),
    });
  };

  const refused = remote.refused?.tab === tab.id ? remote.refused : null;
  useEffect(() => {
    if (!refused) return;
    const timer = window.setTimeout(dismissRefusal, 8000);
    return () => window.clearTimeout(timer);
  }, [refused]);

  const error = remote.errors.get(tab.id);
  const loading = remote.loading.has(tab.id);

  return (
    <div ref={boxRef} className="relative h-full overflow-hidden bg-[#080b11]">
      {loading && <div role="progressbar" aria-label="Loading page" className="ide-loading" />}
      <div
        className="relative mx-auto h-full"
        style={{ width: layout ? layout.w : "100%" }}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Live page: ${title}`}
          className={`absolute inset-0 h-full w-full ${painted ? "" : "invisible"}`}
        />
        {/* Catches the mouse, keyboard, paste and phone keyboards for the page. */}
        <textarea
          ref={inputRef}
          aria-label={`Interact with ${title}`}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPointerDown={onPointer}
          onPointerUp={onPointer}
          onPointerMove={onPointerMove}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onKeyDown={onKey}
          onKeyUp={onKey}
          onPaste={(e) => {
            e.preventDefault();
            send({ type: "text", text: e.clipboardData.getData("text/plain") });
          }}
          onInput={(e) => {
            // Input methods and phone keyboards skip key events.
            if ((e.nativeEvent as InputEvent).isComposing) return;
            if (e.currentTarget.value) send({ type: "text", text: e.currentTarget.value });
            e.currentTarget.value = "";
          }}
          onCompositionEnd={(e) => {
            send({ type: "text", text: e.data });
            e.currentTarget.value = "";
          }}
          className="absolute inset-0 h-full w-full resize-none overflow-hidden opacity-0 outline-none"
          style={{ cursor: remote.cursor, touchAction: focused ? "none" : "pan-y" }}
        />
        {!focused && painted && !error && !refused && remote.status === "ready" && (
          <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/12 bg-[#0a0e16]/92 px-3 py-1 text-xs text-slate-300">
            Click the page to use it
          </p>
        )}
      </div>

      {!painted && !error && remote.status !== "ended" && (
        <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 font-mono text-xs text-slate-400">
          <Loader2 size={14} className="animate-spin" />
          {remote.status === "ready" ? `Opening ${title}` : "Starting Chromium"}
        </div>
      )}
      {refused && (
        <div
          key={refused.n}
          role="alert"
          className="ide-refused absolute inset-x-3 bottom-3 mx-auto flex max-w-xl items-center gap-3 rounded-lg border border-white/12 bg-[#0a0e16] px-3 py-2 text-xs text-slate-300 shadow-lg"
        >
          <ShieldCheck size={15} className="shrink-0 text-amber-300" />
          <span className="min-w-0 flex-1">{refused.message}</span>
          {/^https?:/.test(refused.url) && refused.url !== url && (
            <a href={refused.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sky-300 hover:text-white">
              Open in a real tab <ExternalLink size={11} />
            </a>
          )}
          <button type="button" aria-label="Dismiss" onClick={dismissRefusal} className="shrink-0 text-slate-400 hover:text-white">
            <X size={13} />
          </button>
        </div>
      )}
      {error && (
        <Notice title="This page did not open" text={error} action="Try again" onAction={() => reload(tab.id)} />
      )}
      {remote.status === "ended" && (
        <Notice
          title={remote.reason === "crashed" ? "The browser stopped" : "Browser paused"}
          text={
            remote.reason === "idle"
              ? "Nothing happened for a while, so it was put to sleep."
              : remote.reason === "expired"
                ? "Sessions are limited in time, so everyone gets a turn."
                : remote.reason === "limited"
                  ? "That was a lot at once. Wait a little before you continue."
                  : "The connection to Chromium was lost."
          }
          action="Continue browsing"
          onAction={connect}
        />
      )}
    </div>
  );
}

function Notice({
  title,
  text,
  action,
  onAction,
}: {
  title: string;
  text: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0b0f17]/92 p-6 text-center">
      <p className="font-display text-lg font-semibold text-white">{title}</p>
      <p className="max-w-sm text-sm leading-6 text-slate-400">{text}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-2 rounded-md border border-white/10 bg-white/4 px-4 py-2 text-sm font-semibold text-white hover:bg-white/8"
      >
        {action}
      </button>
    </div>
  );
}
