import { useRef, type ComponentType, type CSSProperties } from "react";
import type { SectionSculptureId } from "@/components/3d/runtime/runtimeStore";
import { useDeviceTilt, useDragOrbit, useInViewport } from "@/hooks/useCss3d";

interface SectionEmblemProps {
  section: SectionSculptureId;
  label: string;
  caption: string;
  className?: string;
}

interface BoxProps {
  w: number;
  h: number;
  d: number;
  className?: string;
  faceClassName?: string;
  style?: CSSProperties;
}

/** A CSS 3D cuboid: six faces positioned around a preserve-3d container. */
function Box({ w, h, d, className = "", faceClassName = "", style }: BoxProps) {
  const face = `css3d-face ${faceClassName}`;
  return (
    <div
      className={`css3d-box ${className}`}
      style={{ width: w, height: h, ...style }}
    >
      <span className={face} style={{ width: w, height: h, transform: `translateZ(${d / 2}px)` }} />
      <span className={face} style={{ width: w, height: h, transform: `rotateY(180deg) translateZ(${d / 2}px)` }} />
      <span
        className={face}
        style={{ width: d, height: h, left: (w - d) / 2, transform: `rotateY(90deg) translateZ(${w / 2}px)` }}
      />
      <span
        className={face}
        style={{ width: d, height: h, left: (w - d) / 2, transform: `rotateY(-90deg) translateZ(${w / 2}px)` }}
      />
      <span
        className={face}
        style={{ width: w, height: d, top: (h - d) / 2, transform: `rotateX(90deg) translateZ(${h / 2}px)` }}
      />
      <span
        className={face}
        style={{ width: w, height: d, top: (h - d) / 2, transform: `rotateX(-90deg) translateZ(${h / 2}px)` }}
      />
    </div>
  );
}

const COMMIT_BARS = [
  { h: 22, tone: "green" },
  { h: 34, tone: "cyan" },
  { h: 16, tone: "green" },
  { h: 40, tone: "green" },
  { h: 26, tone: "cyan" },
  { h: 30, tone: "green" },
  { h: 19, tone: "purple" },
] as const;

const STACK_LAYERS = ["sky", "emerald", "purple", "amber"] as const;

/** About: a crystal core inside orbit rings, circled by a week of commit bars. */
function AboutSculpture() {
  return (
    <div className="css3d-emblem-rig css3d-emblem-about">
      <div className="css3d-spin css3d-anim">
        <span className="css3d-ring css3d-ring-floor" />
        <span className="css3d-ring css3d-ring-tilt css3d-anim" />
        {COMMIT_BARS.map((bar, i) => (
          <span
            key={i}
            className={`css3d-bar css3d-bar-${bar.tone}`}
            style={{
              height: bar.h,
              transform: `rotateY(${(360 / COMMIT_BARS.length) * i}deg) translateZ(46px)`,
            }}
          />
        ))}
        <div className="css3d-core css3d-anim">
          <Box w={22} h={22} d={22} faceClassName="css3d-face-core" />
        </div>
      </div>
    </div>
  );
}

/** Skills: four floating stack layers, frontend to tooling. */
function SkillsSculpture() {
  return (
    <div className="css3d-emblem-rig css3d-emblem-skills">
      {STACK_LAYERS.map((tone, i) => (
        <div
          key={tone}
          className="css3d-layer-slot"
          style={{ transform: `translateZ(${i * 17}px)` }}
        >
          <span
            className={`css3d-layer css3d-layer-${tone} css3d-anim`}
            style={{ animationDelay: `${i * -0.6}s` }}
          />
        </div>
      ))}
    </div>
  );
}

/** Contact: two relay pylons passing a signal through a spinning core. */
function ContactSculpture() {
  return (
    <div className="css3d-emblem-rig css3d-emblem-contact">
      <Box w={14} h={62} d={14} className="css3d-pylon css3d-pylon-left" faceClassName="css3d-face-pylon" />
      <Box w={14} h={62} d={14} className="css3d-pylon css3d-pylon-right" faceClassName="css3d-face-pylon" />
      <span className="css3d-beam" />
      <span className="css3d-signal css3d-anim" />
      <div className="css3d-relay-core css3d-anim">
        <Box w={18} h={18} d={18} faceClassName="css3d-face-core" />
      </div>
      <span className="css3d-ring css3d-ring-relay css3d-anim" />
    </div>
  );
}

const SCULPTURES: Record<SectionSculptureId, ComponentType> = {
  about: AboutSculpture,
  skills: SkillsSculpture,
  contact: ContactSculpture,
};

/**
 * Phone and tablet counterpart of the desktop WebGL section sculptures, built
 * from CSS 3D transforms so no canvas is created. Pauses when off screen and
 * can be dragged to orbit.
 */
export function SectionEmblem({
  section,
  label,
  caption,
  className = "",
}: SectionEmblemProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInViewport(stageRef);
  const orbit = useDragOrbit({ maxRotateX: 24, maxRotateY: 60 });
  useDeviceTilt(stageRef, inView);
  const Sculpture = SCULPTURES[section];

  return (
    <div
      className={`surface-card css3d-scope flex items-center gap-4 rounded-lg p-3 pr-4 lg:hidden ${className}`}
    >
      <div
        ref={stageRef}
        className={`css3d-emblem-stage ${inView ? "" : "css3d-paused"}`}
        data-dragging="false"
        role="img"
        aria-label={`${label} 3D element. Drag to orbit`}
        {...orbit}
      >
        <div className="css3d-emblem-orbit" aria-hidden="true">
          <Sculpture />
        </div>
      </div>
      <div className="min-w-0">
        <span className="block font-mono text-[10px] tracking-wider text-sky-400">
          {label}
        </span>
        <p className="mt-1 text-xs leading-5 text-slate-400">{caption}</p>
      </div>
    </div>
  );
}
