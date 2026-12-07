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
    drag.el.dataset.dragging = "false";
    drag.el.style.setProperty("--drag-rx", "0deg");
    drag.el.style.setProperty("--drag-ry", "0deg");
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
