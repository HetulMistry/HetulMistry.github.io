import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { getPerfTier } from "@/lib/perfTier";
import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  onReady?: () => void;
}

class WebGLErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function supportsWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    if (!window.WebGLRenderingContext) return false;
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const attrs: WebGLContextAttributes = {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      preserveDrawingBuffer: false,
    };
    return Boolean(
      canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs),
    );
  } catch {
    return false;
  }
}

const SECTION_ANCHOR_IDS: { id: SectionSculptureId; domId: string }[] = [
  { id: "about", domId: "about-3d-anchor" },
  { id: "skills", domId: "skills-3d-anchor" },
  { id: "contact", domId: "contact-3d-anchor" },
];

interface CachedBox {
  docCenterX: number;
  docCenterY: number;
  halfH: number;
  hasSize: boolean;
}

interface LayoutGeometryCache {
  dockScrollY: number;
  slot: CachedBox | null;
  anchors: Record<SectionSculptureId, CachedBox | null>;
}

function createLayoutCache(): LayoutGeometryCache {
  return {
    dockScrollY: 800,
    slot: null,
    anchors: {
      about: null,
      skills: null,
      contact: null,
    },
  };
}

function measureLayoutGeometry(cache: LayoutGeometryCache, fallbackVh: number) {
  const sy = window.scrollY;
  const sx = window.scrollX;

  const projectsEl = document.getElementById("projects");
  const slotEl = document.getElementById("projects-ide-slot");

  cache.dockScrollY = projectsEl
    ? Math.max(240, projectsEl.getBoundingClientRect().top + sy - 96)
    : Math.max(240, fallbackVh * 0.9);

  if (slotEl) {
    const rect = slotEl.getBoundingClientRect();
    cache.slot = {
      docCenterX: rect.left + sx + rect.width / 2,
      docCenterY: rect.top + sy + rect.height / 2,
      halfH: rect.height / 2,
      hasSize: rect.width > 0 && rect.height > 0,
    };
  } else {
    cache.slot = null;
  }

  for (let i = 0; i < SECTION_ANCHOR_IDS.length; i++) {
    const entry = SECTION_ANCHOR_IDS[i];
    const el = document.getElementById(entry.domId);
    if (!el) {
      cache.anchors[entry.id] = null;
      continue;
    }
    const rect = el.getBoundingClientRect();
    cache.anchors[entry.id] = {
      docCenterX: rect.left + sx + rect.width / 2,
      docCenterY: rect.top + sy + rect.height / 2,
      halfH: rect.height / 2,
      hasSize: rect.width > 0 && rect.height > 0,
    };
  }
}

function syncStoreFromCache(
  store: RuntimeStore,
  cache: LayoutGeometryCache,
  canvasW?: number,
  canvasH?: number,
) {
  const vh = Math.max(300, canvasH ?? window.innerHeight);
  const vw = Math.max(320, canvasW ?? window.innerWidth);
  const scale = IDE_DISTANCE_FACTOR / 400;

  const y = Math.max(0, window.scrollY);
  const x = window.scrollX;
  const dockScrollY = cache.dockScrollY;

  store.setTargetProgress(THREE.MathUtils.clamp(y / dockScrollY, 0, 1));

  if (cache.slot && cache.slot.hasSize) {
    const viewportCenterX = cache.slot.docCenterX - x;
    const viewportCenterY = cache.slot.docCenterY - y;
    const top = viewportCenterY - cache.slot.halfH;
    const bottom = viewportCenterY + cache.slot.halfH;
    const isVisibleBand = bottom > -140 && top < vh + 140;

    store.setProjectsSlot({
      x: (viewportCenterX - vw / 2) * scale,
      y: -(viewportCenterY - vh / 2) * scale,
      active: isVisibleBand || y < dockScrollY,
    });
  } else {
    store.setProjectsSlot({ x: 0, y: 0, active: true });
  }

  for (let i = 0; i < SECTION_ANCHOR_IDS.length; i++) {
    const entry = SECTION_ANCHOR_IDS[i];
    const box = cache.anchors[entry.id];
    if (!box || !box.hasSize) {
      store.setSectionAnchor(entry.id, { x: 0, y: -20, active: false });
      continue;
    }
    const viewportCenterX = box.docCenterX - x;
    const viewportCenterY = box.docCenterY - y;
    const top = viewportCenterY - box.halfH;
    const bottom = viewportCenterY + box.halfH;
    const inViewportBand = bottom > -160 && top < vh + 160;

    store.setSectionAnchor(entry.id, {
      x: (viewportCenterX - vw / 2) * scale,
      y: -(viewportCenterY - vh / 2) * scale,
      active: inViewportBand,
    });
  }
}

function DomSyncController({
  store,
  layoutCacheRef,
  portalRef,
}: {
  store: RuntimeStore;
  layoutCacheRef: React.MutableRefObject<LayoutGeometryCache>;
  portalRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { size } = useThree();
  const lastPortalVisibleRef = useRef<boolean | null>(null);

  useFrame(() => {
    syncStoreFromCache(store, layoutCacheRef.current, size.width, size.height);
    const slot = store.getProjectsSlot();
    if (portalRef.current && lastPortalVisibleRef.current !== slot.active) {
      lastPortalVisibleRef.current = slot.active;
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
  onReady,
}: RuntimeCanvasProps) {
  const [store] = useState<RuntimeStore>(() => createRuntimeStore());
  const layoutCacheRef = useRef<LayoutGeometryCache>(createLayoutCache());
  const [frameReady, setFrameReady] = useState(false);
  const [webglSupported] = useState(() => supportsWebGL());
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document !== "undefined"
      ? document.visibilityState === "visible"
      : true,
  );
  const portalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!webglSupported) {
      onContextLost();
    }
  }, [onContextLost, webglSupported]);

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
    let measureRaf = 0;

    const measureAndSync = () => {
      measureLayoutGeometry(layoutCacheRef.current, window.innerHeight);
      syncStoreFromCache(store, layoutCacheRef.current);
      store.requestRender();
    };

    const scheduleMeasure = () => {
      if (measureRaf) return;
      measureRaf = requestAnimationFrame(() => {
        measureRaf = 0;
        measureAndSync();
      });
    };

    const onScroll = () => {
      syncStoreFromCache(store, layoutCacheRef.current);
      store.requestRender();
    };

    measureAndSync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("runtime:anchor-mount", scheduleMeasure);

    const mainEl = document.querySelector("main") ?? document.body;
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(scheduleMeasure)
        : null;
    resizeObserver?.observe(mainEl);

    const lateTimer = window.setTimeout(measureAndSync, 400);

    return () => {
      if (measureRaf) cancelAnimationFrame(measureRaf);
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("runtime:anchor-mount", scheduleMeasure);
      window.clearTimeout(lateTimer);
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
      store.requestRender();
    };
    window.addEventListener("runtime:section-3d", onSectionEvent);
    return () =>
      window.removeEventListener("runtime:section-3d", onSectionEvent);
  }, [store]);

  useEffect(() => {
    const onVisibility = () => {
      const visible = document.visibilityState === "visible";
      setTabVisible(visible);
      if (visible) {
        store.requestRender();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [store]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      store.setPointer(
        THREE.MathUtils.clamp(nx, -1, 1),
        THREE.MathUtils.clamp(ny, -1, 1),
      );
      if (
        store.getSmoothedProgress() < 0.995 ||
        store.hasActiveSectionAnchor()
      ) {
        store.requestRender();
      }
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [store]);

  const handleFirstFrame = useCallback(() => {
    setFrameReady(true);
    onReady?.();
  }, [onReady]);

  if (!webglSupported) {
    return null;
  }

  return (
    <WebGLErrorBoundary onError={onContextLost}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500 ease-out"
        style={{ opacity: frameReady ? 1 : 0 }}
      >
        <Suspense fallback={null}>
          <Canvas
            dpr={getPerfTier() === "high" ? [1, 1.5] : [1, 1]}
            frameloop={tabVisible ? "demand" : "never"}
            camera={{
              position: [-2.65, 0.32, 7.45],
              fov: 40,
              near: 0.1,
              far: 40,
            }}
            gl={{
              antialias: getPerfTier() === "high",
              alpha: false,
              powerPreference: getPerfTier() === "high" ? "high-performance" : "default",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.06,
            }}
            onCreated={({ gl }) => {
              // Skip synchronous GL shader/program log queries in production builds
              gl.debug.checkShaderErrors = import.meta.env.DEV;
              const canvas = gl.domElement;
              canvas.addEventListener("webglcontextlost", (event) => {
                event.preventDefault();
                onContextLost();
              });
            }}
          >
            <DomSyncController
              store={store}
              layoutCacheRef={layoutCacheRef}
              portalRef={portalRef}
            />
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
        data-hero-overlay="true"
        className="pointer-events-none fixed inset-0 z-15 overflow-hidden transition-opacity duration-500 ease-out"
        style={{ opacity: frameReady ? 1 : 0 }}
      />
    </WebGLErrorBoundary>
  );
}
