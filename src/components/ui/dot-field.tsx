import { useEffect, useRef } from "react";
import { getPerfTier } from "@/lib/perfTier";
import { useTheme } from "@/lib/theme";

const GAP = 28;
const REACH = 150;
const FRAME = 1000 / 24;

/**
 * The dotted bench behind the hero. Dots lean away from the pointer, a click
 * sends a ring through them, and a slow swell keeps the surface alive.
 * It draws nothing while off screen, and stays a CSS pattern with reduced motion.
 * Touch screens have no pointer to follow, so there it only wakes up for a tap.
 */
export function DotField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme, customTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (
      !canvas ||
      !host ||
      !context ||
      getPerfTier() === "low" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;

    const style = getComputedStyle(canvas);
    const quiet = style.getPropertyValue("--bench-dot").trim();
    const mark = style.getPropertyValue("--mark").trim();
    const pointer = { x: -999, y: -999, pull: 0, target: 0 };
    let ring: { x: number; y: number; at: number } | null = null;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let visible = true;
    const touch = window.matchMedia("(pointer: coarse)").matches;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = host.clientWidth;
      height = host.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - last < FRAME - 2) return;
      last = now;
      pointer.pull += (pointer.target - pointer.pull) * 0.16;
      const radius = ring ? (now - ring.at) * 0.7 : 0;
      if (ring && radius > Math.hypot(width, height)) ring = null;
      if (touch && !ring) cancelAnimationFrame(frame);

      context.clearRect(0, 0, width, height);
      const lit: number[] = [];
      context.fillStyle = quiet;
      for (let y = GAP / 2; y < height; y += GAP) {
        for (let x = GAP / 2; x < width; x += GAP) {
          let dx = 0;
          let dy = touch ? 0 : Math.sin(x * 0.006 + y * 0.009 + now * 0.0009) * 2.5;
          let near = 0;

          const px = x - pointer.x;
          const py = y - pointer.y;
          const close =
            pointer.pull > 0.01 && Math.abs(px) < REACH && Math.abs(py) < REACH;
          const far = close ? Math.hypot(px, py) : REACH;
          if (far < REACH) {
            near = (1 - far / REACH) * pointer.pull;
            dx += (px / (far || 1)) * near * 20;
            dy += (py / (far || 1)) * near * 20;
          }
          if (ring) {
            const rx = x - ring.x;
            const ry = y - ring.y;
            const away = Math.hypot(rx, ry);
            const crest = Math.max(0, 1 - Math.abs(away - radius) / 70);
            dx += (rx / (away || 1)) * crest * 14;
            dy += (ry / (away || 1)) * crest * 14;
            near = Math.max(near, crest * Math.max(0, 1 - radius / 900));
          }
          if (near > 0.08) lit.push(x + dx, y + dy, near);
          else context.fillRect(x + dx - 1, y + dy - 1, 2, 2);
        }
      }
      context.fillStyle = mark;
      for (let i = 0; i < lit.length; i += 3) {
        const size = 2 + lit[i + 2]! * 2;
        context.globalAlpha = 0.25 + lit[i + 2]! * 0.75;
        context.fillRect(lit[i]! - size / 2, lit[i + 1]! - size / 2, size, size);
      }
      context.globalAlpha = 1;
    };

    const run = () => {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const place = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
      return pointer.y < box.height;
    };
    const onMove = (event: PointerEvent) => {
      if (visible) pointer.target = place(event) && event.pointerType === "mouse" ? 1 : 0;
    };
    const onDown = (event: PointerEvent) => {
      if (!visible || !place(event)) return;
      ring = { x: pointer.x, y: pointer.y, at: performance.now() };
      if (touch) run();
    };
    const onLeave = () => {
      pointer.target = 0;
    };

    resize();
    host.style.backgroundImage = "none";
    const size = new ResizeObserver(() => {
      resize();
      // Resizing wipes the canvas, and a sleeping field has no next frame.
      if (touch) run();
    });
    size.observe(host);
    const view = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      run();
    });
    view.observe(host);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", run);

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      host.style.backgroundImage = "";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", run);
    };
  }, [theme, customTheme]);

  return (
    <div aria-hidden="true" className="bench-dots absolute inset-0 z-0">
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
}
