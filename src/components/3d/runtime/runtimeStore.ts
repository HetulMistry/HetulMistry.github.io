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
  getSectionHovered: (id: SectionSculptureId) => boolean;
  setSectionHovered: (id: SectionSculptureId, hovered: boolean) => void;
  triggerSectionPulse: (id: SectionSculptureId) => void;
  getSectionPulseTimestamp: (id: SectionSculptureId) => number;
}

export function createRuntimeStore(): RuntimeStore {
  let targetProgress = 0;
  let smoothedProgress = 0;
  let pointerX = 0;
  let pointerY = 0;

  let projectsSlot: SectionAnchorCoords = { x: 0, y: 0, active: true };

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
    getPointer: () => ({ x: pointerX, y: pointerY }),
    setPointer: (x, y) => {
      pointerX = x;
      pointerY = y;
    },
    getProjectsSlot: () => projectsSlot,
    setProjectsSlot: (coords) => {
      projectsSlot = coords;
    },
    getSectionAnchor: (id) => anchors[id],
    setSectionAnchor: (id, coords) => {
      anchors[id] = coords;
    },
    getSectionHovered: (id) => hovered[id],
    setSectionHovered: (id, value) => {
      hovered[id] = value;
    },
    triggerSectionPulse: (id) => {
      pulseTimestamps[id] = performance.now() * 0.001;
    },
    getSectionPulseTimestamp: (id) => pulseTimestamps[id],
  };
}
