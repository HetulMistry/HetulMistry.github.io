import { useRef, type PointerEvent, type ReactNode } from "react";

interface DeskWindowProps {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Lets a mouse move the window by its title bar. Double-click puts it back. */
  draggable?: boolean;
  front?: boolean;
  onFront?: () => void;
}

export function DeskWindow({
  title,
  actions,
  children,
  className = "",
  draggable = false,
  front,
  onFront,
}: DeskWindowProps) {
  const root = useRef<HTMLDivElement>(null);
  const at = useRef({ x: 0, y: 0 });
  const grab = useRef<{ x: number; y: number } | null>(null);

  const move = (x: number, y: number) => {
    at.current = { x, y };
    root.current!.style.translate = `${x}px ${y}px`;
  };

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if ((event.target as Element).closest("button, a")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    grab.current = {
      x: event.clientX - at.current.x,
      y: event.clientY - at.current.y,
    };
    root.current!.setAttribute("data-dragging", "");
  };

  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (!grab.current) return;
    // Far enough to rearrange the desk, never far enough to lose the window.
    const limit = (value: number, max: number) =>
      Math.max(-max, Math.min(max, value));
    move(
      limit(event.clientX - grab.current.x, 360),
      limit(event.clientY - grab.current.y, 200),
    );
  };

  const drop = () => {
    grab.current = null;
    root.current!.removeAttribute("data-dragging");
  };

  return (
    <div
      ref={root}
      className={`desk-window ${className}`}
      data-front={front}
      style={{ zIndex: front ? 2 : 1 }}
      onPointerDownCapture={onFront}
      onFocusCapture={onFront}
    >
      <div
        className="panel-bar desk-window-bar text-slate-400"
        data-draggable={draggable || undefined}
        onPointerDown={draggable ? start : undefined}
        onPointerMove={draggable ? drag : undefined}
        onPointerUp={draggable ? drop : undefined}
        onPointerCancel={draggable ? drop : undefined}
        onDoubleClick={draggable ? () => move(0, 0) : undefined}
      >
        <span className="min-w-0 truncate">{title}</span>
        {actions}
      </div>
      {children}
    </div>
  );
}
