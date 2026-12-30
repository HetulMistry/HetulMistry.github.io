import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";

const DRAG_THRESHOLD_PX = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

interface DragOrbitOptions {
  /** Fired for a press that ends without dragging. */
  onTap?: () => void;
  maxRotateX?: number;
  maxRotateY?: number;
}

/**
 * Pointer handlers that orbit a CSS 3D stage by writing `--drag-rx` / `--drag-ry`
 * onto the element and springing back on release. The stage should use
 * `touch-action: pan-y`, so vertical swipes still scroll the page on phones.
 */
export function useDragOrbit({
  onTap,
  maxRotateX = 18,
  maxRotateY = 38,
}: DragOrbitOptions = {}) {
  const dragRef = useRef<{
    el: HTMLElement;
    x: number;
    y: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  const reset = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    const { el } = drag;
    el.dataset.dragging = "false";
    // The spring back is the only eased move. Scroll and tilt write every frame,
    // and easing those would restart a transition each time and trail the finger.
    el.dataset.settling = "";
    window.setTimeout(() => delete el.dataset.settling, 700);
    el.style.setProperty("--drag-rx", "0deg");
    el.style.setProperty("--drag-ry", "0deg");
  }, []);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = {
      el: event.currentTarget,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      pointerId: event.pointerId,
    };
    event.currentTarget.dataset.dragging = "true";
  }, []);

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
        drag.moved = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }
      if (!drag.moved) return;
      drag.el.style.setProperty(
        "--drag-ry",
        `${clamp(dx * 0.32, -maxRotateY, maxRotateY).toFixed(2)}deg`,
      );
      drag.el.style.setProperty(
        "--drag-rx",
        `${clamp(-dy * 0.22, -maxRotateX, maxRotateX).toFixed(2)}deg`,
      );
    },
    [maxRotateX, maxRotateY],
  );

  const onPointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      const wasTap =
        !!drag && drag.pointerId === event.pointerId && !drag.moved;
      reset();
      if (wasTap) onTap?.();
    },
    [onTap, reset],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: reset,
    onLostPointerCapture: reset,
  };
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Tracks the user's reduced-motion preference. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(REDUCED_MOTION_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/**
 * True while the element is near the viewport. CSS 3D scenes use it to pause
 * their animations and scroll listeners when off screen, saving battery on phones.
 */
export function useInViewport(
  ref: RefObject<Element | null>,
  rootMargin = "120px 0px",
): boolean {
  // Without IntersectionObserver, treat the element as always visible.
  const [inView, setInView] = useState(
    () => typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}

type OrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

/**
 * Lets a phone's gyroscope orbit a CSS 3D stage: tilting the device writes
 * `--drag-rx` / `--drag-ry` (ignored while a finger is dragging). iOS needs a
 * permission prompt, requested on the first touch of the stage.
 */
export function useDeviceTilt(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  { maxRotateX = 14, maxRotateY = 22 } = {},
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !active || typeof window === "undefined") return;
    if (!("DeviceOrientationEvent" in window)) return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;

    let baseline: { beta: number; gamma: number } | null = null;
    let frame = 0;
    let listening = false;
    let rx = 0;
    let ry = 0;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null || el.dataset.dragging === "true") return;
      baseline ??= { beta: e.beta, gamma: e.gamma };
      const toX = clamp(-(e.beta - baseline.beta) * 0.5, -maxRotateX, maxRotateX);
      const toY = clamp((e.gamma - baseline.gamma) * 0.7, -maxRotateY, maxRotateY);
      // A phone in the hand always trembles a little. Only real tilts redraw.
      if (frame || Math.abs(toX - rx) + Math.abs(toY - ry) < 0.4) return;
      rx += (toX - rx) * 0.2;
      ry += (toY - ry) * 0.2;
      frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.setProperty("--drag-rx", `${rx.toFixed(2)}deg`);
        el.style.setProperty("--drag-ry", `${ry.toFixed(2)}deg`);
      });
    };
    const listen = () => {
      if (listening) return;
      listening = true;
      window.addEventListener("deviceorientation", onOrient);
    };

    const Ctor = window.DeviceOrientationEvent as OrientationCtor;
    const onFirstTouch = () => {
      Ctor.requestPermission?.()
        .then((r) => r === "granted" && listen())
        .catch(() => {});
    };
    if (typeof Ctor.requestPermission === "function") {
      el.addEventListener("pointerdown", onFirstTouch, { once: true });
    } else {
      listen();
    }
    return () => {
      el.removeEventListener("pointerdown", onFirstTouch);
      window.removeEventListener("deviceorientation", onOrient);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, active, maxRotateX, maxRotateY]);
}
