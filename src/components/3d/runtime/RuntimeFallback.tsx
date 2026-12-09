import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import {
  useDeviceTilt,
  useDragOrbit,
  useInViewport,
  usePrefersReducedMotion,
} from "@/hooks/useCss3d";

interface RuntimeFallbackProps {
  /** Called when the scene is tapped (not dragged) or activated by keyboard. */
  onActivate?: () => void;
}

type PanelStyle = CSSProperties & {
  "--px"?: number;
  "--py"?: number;
  "--pz"?: number;
  "--pry"?: number;
};

const EXPLORER_ROWS = [62, 48, 70, 40, 56, 44];
const EDITOR_LINES: { width: number; indent: number; tone: string }[] = [
  { width: 46, indent: 0, tone: "css3d-tone-purple" },
  { width: 64, indent: 0, tone: "css3d-tone-green" },
  { width: 52, indent: 8, tone: "css3d-tone-line" },
  { width: 70, indent: 8, tone: "css3d-tone-accent" },
  { width: 38, indent: 16, tone: "css3d-tone-line" },
  { width: 58, indent: 8, tone: "css3d-tone-green" },
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Spatial IDE for viewports that don't run the WebGL runtime (phones, tablets,
 * reduced motion, missing WebGL). Built from CSS 3D transforms instead of a
 * canvas: the panels float apart in depth and click together as the card
 * scrolls up, mirroring the desktop choreography, and can be dragged to orbit.
 */
export function RuntimeFallback({ onActivate }: RuntimeFallbackProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const orbit = useDragOrbit({ onTap: onActivate });
  const reducedMotion = usePrefersReducedMotion();
  const inView = useInViewport(stageRef);
  useDeviceTilt(stageRef, inView && !reducedMotion);

  // Scroll-linked assembly: exploded low in the viewport, joined near the top.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (reducedMotion) {
      stage.style.setProperty("--spread", "0.5");
      return;
    }
    if (!inView) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = stage.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const centre = rect.top + rect.height / 2;
      const spread = clamp((centre - vh * 0.18) / (vh * 0.62), 0, 1);
      stage.style.setProperty("--spread", spread.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [inView, reducedMotion]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onActivate) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onActivate();
    }
  };

  return (
    <div
      className="surface-card css3d-scope relative overflow-hidden rounded-lg p-5"
      aria-label="RUNTIME Spatial IDE preview"
    >
      <div className="mb-2 flex items-center justify-between border-b border-white/8 pb-2.5 font-mono text-[11px]">
        <span className="text-slate-400">~/hetulmistry/index.tsx</span>
        <span className="text-sky-400">SPATIAL IDE</span>
      </div>

      <div
        ref={stageRef}
        className={`css3d-stage ${inView ? "" : "css3d-paused"}`}
        data-dragging="false"
        role={onActivate ? "button" : "img"}
        tabIndex={onActivate ? 0 : undefined}
        aria-label={
          onActivate
            ? "3D workspace preview. Drag to orbit, or activate to open the projects workspace"
            : "3D workspace preview. Drag to orbit"
        }
        {...orbit}
        onKeyDown={handleKeyDown}
      >
        <div className="css3d-rig" aria-hidden="true">
          <div className="css3d-sway">
            <div className="css3d-floor" />

            <div
              className="css3d-panel css3d-backplate"
              style={{ "--pz": -70 } as PanelStyle}
            />

            <div
              className="css3d-panel css3d-header"
              style={{ "--py": -16, "--pz": 34 } as PanelStyle}
            >
              <span className="css3d-dot bg-[#ff5f57]" />
              <span className="css3d-dot bg-[#ffbd2e]" />
              <span className="css3d-dot bg-[#28c840]" />
              <span className="css3d-path">src › projects › portfolio.tsx</span>
            </div>

            <div
              className="css3d-panel css3d-explorer"
              style={{ "--px": -22, "--pz": 56, "--pry": 16 } as PanelStyle}
            >
              <span className="css3d-label">EXPLORER</span>
              {EXPLORER_ROWS.map((width, i) => (
                <span
                  key={i}
                  className={`css3d-row ${i === 2 ? "css3d-row-active" : ""}`}
                  style={{ width: `${width}%`, marginLeft: i > 1 ? "10%" : 0 }}
                />
              ))}
            </div>

            <div
              className="css3d-panel css3d-editor"
              style={{ "--pz": 8 } as PanelStyle}
            >
              {EDITOR_LINES.map((line, i) => (
                <span
                  key={i}
                  className={`css3d-code ${line.tone} ${i === 3 ? "css3d-code-active" : ""}`}
                  style={{ width: `${line.width}%`, marginLeft: `${line.indent}%` }}
                />
              ))}
            </div>

            <div
              className="css3d-panel css3d-terminal"
              style={{ "--py": 18, "--pz": 82 } as PanelStyle}
            >
              <span className="css3d-prompt">$</span>
              <span className="css3d-cmd">npm run dev</span>
              <span className="css3d-cursor css3d-anim" />
            </div>

            <div
              className="css3d-panel css3d-chip"
              style={{ "--px": 14, "--py": -6, "--pz": 110 } as PanelStyle}
            >
              <span className="css3d-live css3d-anim" />
              Live
            </div>
          </div>
        </div>
      </div>

      <p className="mt-1 font-mono text-[11px] text-slate-400">
        {onActivate
          ? "Drag or tilt your phone · tap to open the IDE"
          : "Drag or tilt your phone to orbit"}
      </p>
    </div>
  );
}
