import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useActivityData } from "@/hooks/useActivityData";
import { IDE_DISTANCE_FACTOR } from "./camera/CameraPath";
import {
  createRuntimeStore,
  type RuntimeStore,
  type SectionInteractionEvent,
  type SectionSculptureId,
} from "./runtimeStore";
import { RuntimeWorld } from "./RuntimeWorld";
import type {
  HeroPanelKind,
  SpatialIDEContentProps,
} from "./world/SpatialIDE";

interface RuntimeCanvasProps {
  reducedMotion: boolean;
  ideProps: Omit<SpatialIDEContentProps, "activityData" | "activityLoading">;
  onClickPanel: (panel: HeroPanelKind) => void;
  onContextLost: () => void;
}

const SECTION_ANCHOR_IDS: { id: SectionSculptureId; domId: string }[] = [
  { id: "about", domId: "about-3d-anchor" },
  { id: "skills", domId: "skills-3d-anchor" },
  { id: "contact", domId: "contact-3d-anchor" },
];

function syncStoreWithDom(
  store: RuntimeStore,
  canvasW?: number,
  canvasH?: number,
) {
  const vh = Math.max(300, canvasH ?? window.innerHeight);
  const vw = Math.max(320, canvasW ?? window.innerWidth);
  const scale = IDE_DISTANCE_FACTOR / 400;

  const projectsEl = document.getElementById("projects");
  const slotEl = document.getElementById("projects-ide-slot");

  // Finish Hero -> 1:1 dock right when #projects reaches its 96px scroll-padding top
  const dockScrollY = projectsEl
    ? Math.max(240, projectsEl.getBoundingClientRect().top + window.scrollY - 96)
    : vh * 0.9;

  const y = Math.max(0, window.scrollY);
  store.setTargetProgress(THREE.MathUtils.clamp(y / dockScrollY, 0, 1));

  if (slotEl) {
    const rect = slotEl.getBoundingClientRect();
    const slotCenterX = rect.left + rect.width / 2;
    const slotCenterY = rect.top + rect.height / 2;
    const isVisibleBand = rect.bottom > -140 && rect.top < vh + 140;

    store.setProjectsSlot({
      x: (slotCenterX - vw / 2) * scale,
      y: -(slotCenterY - vh / 2) * scale,
      active: isVisibleBand || y < dockScrollY,
    });
  } else {
    store.setProjectsSlot({ x: 0, y: 0, active: true });
  }

  for (const entry of SECTION_ANCHOR_IDS) {
    const el = document.getElementById(entry.domId);
    if (!el) {
      store.setSectionAnchor(entry.id, { x: 0, y: -20, active: false });
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      store.setSectionAnchor(entry.id, { x: 0, y: -20, active: false });
      continue;
    }

    const centerScreenX = rect.left + rect.width / 2;
    const centerScreenY = rect.top + rect.height / 2;
    const inViewportBand = rect.bottom > -160 && rect.top < vh + 160;

    store.setSectionAnchor(entry.id, {
      x: (centerScreenX - vw / 2) * scale,
      y: -(centerScreenY - vh / 2) * scale,
      active: inViewportBand,
    });
  }
}

function DomSyncController({
  store,
  portalRef,
}: {
  store: RuntimeStore;
  portalRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { size } = useThree();

  useFrame(() => {
    syncStoreWithDom(store, size.width, size.height);
    const slot = store.getProjectsSlot();
    if (portalRef.current) {
      portalRef.current.style.visibility = slot.active ? "visible" : "hidden";
    }
  });

  return null;
}

export default function RuntimeCanvas({
  reducedMotion,
  ideProps,
  onClickPanel,
  onContextLost,
}: RuntimeCanvasProps) {
  const [store] = useState<RuntimeStore>(() => createRuntimeStore());
  const [frameReady, setFrameReady] = useState(false);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document !== "undefined"
      ? document.visibilityState === "visible"
      : true,
  );
  const portalRef = useRef<HTMLDivElement>(null);

  const { data: activityData, isLoading: activityLoading } = useActivityData();
  const mergedIdeProps: SpatialIDEContentProps = useMemo(
    () => ({
      ...ideProps,
      activityData,
      activityLoading,
    }),
    [activityData, activityLoading, ideProps],
  );

  useEffect(() => {
    const sync = () => syncStoreWithDom(store);

    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(sync)
        : null;
    resizeObserver?.observe(document.body);

    const lateTimer = window.setTimeout(sync, 500);
    const lazyTimer = window.setTimeout(sync, 1400);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.clearTimeout(lateTimer);
      window.clearTimeout(lazyTimer);
    };
  }, [store]);

  useEffect(() => {
    const onSectionEvent = (e: Event) => {
      const detail = (e as CustomEvent<SectionInteractionEvent>).detail;
      if (!detail) return;
      if (detail.action === "hover") {
        store.setSectionHovered(detail.section, true);
      } else if (detail.action === "leave") {
        store.setSectionHovered(detail.section, false);
      } else if (detail.action === "click") {
        store.triggerSectionPulse(detail.section);
      }
    };
    window.addEventListener("runtime:section-3d", onSectionEvent);
    return () =>
      window.removeEventListener("runtime:section-3d", onSectionEvent);
  }, [store]);

  useEffect(() => {
    const onVisibility = () => {
      setTabVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      store.setPointer(
        THREE.MathUtils.clamp(nx, -1, 1),
        THREE.MathUtils.clamp(ny, -1, 1),
      );
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [store]);

  const handleFirstFrame = useCallback(() => {
    setFrameReady(true);
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ease-out"
        style={{ opacity: frameReady ? 1 : 0 }}
      >
        <Suspense fallback={null}>
          <Canvas
            dpr={[1, 1.5]}
            frameloop={tabVisible ? "always" : "never"}
            camera={{
              position: [-2.65, 0.32, 7.45],
              fov: 40,
              near: 0.1,
              far: 40,
            }}
            gl={{
              antialias: true,
              alpha: false,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.06,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              canvas.addEventListener("webglcontextlost", (event) => {
                event.preventDefault();
                onContextLost();
              });
            }}
          >
            <DomSyncController store={store} portalRef={portalRef} />
            <RuntimeWorld
              store={store}
              reducedMotion={reducedMotion}
              portalRef={portalRef}
              ideProps={mergedIdeProps}
              onClickPanel={onClickPanel}
              onFirstFrame={handleFirstFrame}
            />
          </Canvas>
        </Suspense>
      </div>

      {/* Dedicated CSS3D portal container layered cleanly below Navbar/Modals (z-50) and section headings (z-20) */}
      <div
        ref={portalRef}
        className="pointer-events-none fixed inset-0 z-15 overflow-hidden transition-opacity duration-500 ease-out"
        style={{ opacity: frameReady ? 1 : 0 }}
      />
    </>
  );
}
