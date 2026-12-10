export type SectionSculptureId = "about" | "skills" | "contact";

export interface SectionAnchorCoords {
  x: number;
  y: number;
  active: boolean;
}

export interface SectionInteractionEvent {
  section: SectionSculptureId;
  action: "hover" | "leave" | "click";
}

export interface RuntimeStore {
  getTargetProgress: () => number;
  setTargetProgress: (v: number) => void;
  getSmoothedProgress: () => number;
  setSmoothedProgress: (v: number) => void;
  getPointer: () => { x: number; y: number };
  setPointer: (x: number, y: number) => void;
  getProjectsSlot: () => SectionAnchorCoords;
  setProjectsSlot: (coords: SectionAnchorCoords) => void;
  getSectionAnchor: (id: SectionSculptureId) => SectionAnchorCoords;
  setSectionAnchor: (id: SectionSculptureId, coords: SectionAnchorCoords) => void;
  hasActiveSectionAnchor: () => boolean;
  getSectionHovered: (id: SectionSculptureId) => boolean;
  setSectionHovered: (id: SectionSculptureId, hovered: boolean) => void;
  triggerSectionPulse: (id: SectionSculptureId) => void;
  getSectionPulseTimestamp: (id: SectionSculptureId) => number;
  hasActiveSectionPulse: (nowSec?: number) => boolean;
  isCameraAnimating: () => boolean;
  setCameraAnimating: (v: boolean) => void;
  isHoverAnimating: () => boolean;
  setHoverAnimating: (v: boolean) => void;
  /** Records user input (pointer, scroll, hover) that should drive full-rate rendering. */
  noteInput: () => void;
  /** performance.now() timestamp of the last recorded input. */
  getLastInputAt: () => number;
  setInvalidateCallback: (cb: (() => void) | null) => void;
  requestRender: () => void;
}

export function createRuntimeStore(): RuntimeStore {
  let targetProgress = 0;
  let smoothedProgress = 0;
  let pointerX = 0;
  let pointerY = 0;
  const pointerCached = { x: 0, y: 0 };
  let cameraAnimating = false;
  let hoverAnimating = false;
  let invalidateCb: (() => void) | null = null;
  let lastInputAt = typeof performance !== "undefined" ? performance.now() : 0;

  const projectsSlot: SectionAnchorCoords = { x: 0, y: 0, active: true };

  const anchors: Record<SectionSculptureId, SectionAnchorCoords> = {
    about: { x: 0, y: -10, active: false },
    skills: { x: 0, y: -14, active: false },
    contact: { x: 0, y: -18, active: false },
  };

  const hovered: Record<SectionSculptureId, boolean> = {
    about: false,
    skills: false,
    contact: false,
  };

  const pulseTimestamps: Record<SectionSculptureId, number> = {
    about: 0,
    skills: 0,
    contact: 0,
  };

  return {
    getTargetProgress: () => targetProgress,
    setTargetProgress: (v) => {
      targetProgress = v;
    },
    getSmoothedProgress: () => smoothedProgress,
    setSmoothedProgress: (v) => {
      smoothedProgress = v;
    },
    getPointer: () => {
      pointerCached.x = pointerX;
      pointerCached.y = pointerY;
      return pointerCached;
    },
    setPointer: (x, y) => {
      pointerX = x;
      pointerY = y;
    },
    getProjectsSlot: () => projectsSlot,
    setProjectsSlot: (coords) => {
      projectsSlot.x = coords.x;
      projectsSlot.y = coords.y;
      projectsSlot.active = coords.active;
    },
    getSectionAnchor: (id) => anchors[id],
    setSectionAnchor: (id, coords) => {
      const target = anchors[id];
      target.x = coords.x;
      target.y = coords.y;
      target.active = coords.active;
    },
    hasActiveSectionAnchor: () =>
      anchors.about.active || anchors.skills.active || anchors.contact.active,
    getSectionHovered: (id) => hovered[id],
    setSectionHovered: (id, value) => {
      hovered[id] = value;
    },
    triggerSectionPulse: (id) => {
      pulseTimestamps[id] = performance.now() * 0.001;
    },
    getSectionPulseTimestamp: (id) => pulseTimestamps[id],
    hasActiveSectionPulse: (nowSec = performance.now() * 0.001) =>
      (pulseTimestamps.about > 0 && nowSec - pulseTimestamps.about < 1.25) ||
      (pulseTimestamps.skills > 0 && nowSec - pulseTimestamps.skills < 1.25) ||
      (pulseTimestamps.contact > 0 && nowSec - pulseTimestamps.contact < 1.25),
    isCameraAnimating: () => cameraAnimating,
    setCameraAnimating: (v) => {
      cameraAnimating = v;
    },
    isHoverAnimating: () => hoverAnimating,
    setHoverAnimating: (v) => {
      hoverAnimating = v;
    },
    noteInput: () => {
      lastInputAt = performance.now();
    },
    getLastInputAt: () => lastInputAt,
    setInvalidateCallback: (cb) => {
      invalidateCb = cb;
    },
    requestRender: () => {
      invalidateCb?.();
    },
  };
}
