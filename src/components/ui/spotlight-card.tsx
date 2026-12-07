import {
  useEffect,
  useRef,
  type HTMLAttributes,
  type MouseEvent,
} from "react";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  spotlightColor?: string;
}

export function SpotlightCard({
  children,
  className,
  spotlightColor = "rgba(56, 189, 248, 0.12)",
  onMouseEnter,
  onMouseMove,
  ...props
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<{ left: number; top: number } | null>(null);
  const posRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      rectRef.current = { left: rect.left, top: rect.top };
    }
    onMouseEnter?.(event);
  };

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    let cached = rectRef.current;
    if (!cached && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      cached = { left: rect.left, top: rect.top };
      rectRef.current = cached;
    }
    if (cached) {
      posRef.current.x = event.clientX - cached.left;
      posRef.current.y = event.clientY - cached.top;
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = 0;
          if (glowRef.current) {
            glowRef.current.style.transform = `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`;
          }
        });
      }
    }
    onMouseMove?.(event);
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      className={cn(
        "surface-card group/spotlight relative overflow-hidden",
        className,
      )}
      {...props}
    >
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-[560px] w-[560px] -ml-[280px] -mt-[280px] rounded-full opacity-0 transition-opacity duration-300 will-change-transform group-hover/spotlight:opacity-100"
        style={{
          background: `radial-gradient(circle, ${spotlightColor} 0%, transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
