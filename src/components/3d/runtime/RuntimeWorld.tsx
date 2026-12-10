import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getTheme, useTheme } from "@/lib/theme";
import { CameraRig } from "./camera/CameraRig";
import { RuntimeEnvironment } from "./materials/RuntimeEnvironment";
import { createRuntimeMaterialSet } from "./materials/runtimeMaterials";
import type { RuntimeStore } from "./runtimeStore";
import {
  SpatialIDE,
  type HeroPanelKind,
  type SpatialIDEContentProps,
} from "./world/SpatialIDE";
import { SectionSculptures } from "./world/SectionSculptures";

interface RuntimeWorldProps {
  store: RuntimeStore;
  reducedMotion: boolean;
  portalRef: React.RefObject<HTMLDivElement | null>;
  ideProps: SpatialIDEContentProps;
  onClickPanel: (panel: HeroPanelKind) => void;
  onFirstFrame: () => void;
}

/** Full-rate ambient rendering continues this long after the last input. */
const AMBIENT_ACTIVE_WINDOW_MS = 4000;
/** Frame interval for ambient motion once the page is idle (~24 fps). */
const AMBIENT_IDLE_FRAME_MS = 42;

function DemandLoopController({
  store,
  reducedMotion,
}: {
  store: RuntimeStore;
  reducedMotion: boolean;
}) {
  const { invalidate, gl, scene, camera } = useThree();
  const prewarmedRef = useRef(false);

  useEffect(() => {
    if (!prewarmedRef.current) {
      prewarmedRef.current = true;
      // Pre-compile all scene shaders (including initially-hidden section sculptures)
      // so scrolling down never triggers a mid-scroll WebGL program compile stall.
      const hiddenGroups: THREE.Object3D[] = [];
      scene.traverse((obj) => {
        if (!obj.visible) {
          hiddenGroups.push(obj);
          obj.visible = true;
        }
      });
      try {
        gl.compile(scene, camera);
      } finally {
        for (let i = 0; i < hiddenGroups.length; i++) {
          hiddenGroups[i].visible = false;
        }
      }
    }
  }, [camera, gl, scene]);

  useEffect(() => {
    store.setInvalidateCallback(invalidate);
    invalidate();
    return () => {
      store.setInvalidateCallback(null);
    };
  }, [invalidate, store]);

  const ambientTimerRef = useRef(0);

  useEffect(() => {
    return () => window.clearTimeout(ambientTimerRef.current);
  }, []);

  useFrame(() => {
    // Transitions the user is actively driving always render at full rate.
    if (
      store.isCameraAnimating() ||
      store.isHoverAnimating() ||
      store.hasActiveSectionPulse()
    ) {
      invalidate();
      return;
    }

    // Ambient motion (hero float, sculpture spin) only needs full rate right
    // after input; once idle it drops to a low frame rate so an untouched
    // page doesn't keep the main thread and GPU busy.
    const p = store.getSmoothedProgress();
    const wantsAmbient =
      !reducedMotion && (p < 0.998 || store.hasActiveSectionAnchor());
    if (!wantsAmbient) return;

    const idleMs = performance.now() - store.getLastInputAt();
    if (idleMs < AMBIENT_ACTIVE_WINDOW_MS) {
      invalidate();
    } else if (!ambientTimerRef.current) {
      ambientTimerRef.current = window.setTimeout(() => {
        ambientTimerRef.current = 0;
        invalidate();
      }, AMBIENT_IDLE_FRAME_MS);
    }
  });

  return null;
}

export function RuntimeWorld({
  store,
  reducedMotion,
  portalRef,
  ideProps,
  onClickPanel,
  onFirstFrame,
}: RuntimeWorldProps) {
  const { theme, customTheme } = useTheme();
  const isLight = theme === "light";
  const firstFrameFiredRef = useRef(false);
  const pointerLightRef = useRef<THREE.PointLight>(null);
  const materials = useMemo(() => createRuntimeMaterialSet(getTheme()), []);

  useEffect(() => {
    materials.applyTheme(theme);
    store.requestRender();
  }, [materials, store, theme, customTheme]);

  useEffect(() => {
    return () => {
      materials.dispose();
    };
  }, [materials]);

  useFrame((_state, delta) => {
    if (!firstFrameFiredRef.current) {
      firstFrameFiredRef.current = true;
      onFirstFrame();
    }

    if (pointerLightRef.current) {
      const p = store.getSmoothedProgress();
      const spread = 1 - THREE.MathUtils.smoothstep(p, 0.2, 0.85);
      pointerLightRef.current.intensity = 1.6 * spread;
      if (spread > 0.001) {
        const pointer = store.getPointer();
        const damp = 1 - Math.exp(-7 * Math.min(delta, 0.05));
        pointerLightRef.current.position.x = THREE.MathUtils.lerp(
          pointerLightRef.current.position.x,
          pointer.x * 2.4,
          damp,
        );
        pointerLightRef.current.position.y = THREE.MathUtils.lerp(
          pointerLightRef.current.position.y,
          -pointer.y * 1.4 + 0.3,
          damp,
        );
      }
    }
  });

  return (
    <>
      <color attach="background" args={[customTheme?.bg ?? (isLight ? "#eef2f7" : "#08090C")]} />

      <RuntimeEnvironment theme={theme} />

      <hemisphereLight
        args={[
          isLight ? "#ffffff" : "#e2e8f0",
          isLight ? "#94a3b8" : "#1e293b",
          isLight ? 1.15 : 1.05,
        ]}
      />
      <ambientLight intensity={isLight ? 0.95 : 0.78} />
      <directionalLight
        position={[4, 6, 10]}
        intensity={isLight ? 1.85 : 2.25}
        color="#F8FAFC"
      />
      <directionalLight
        position={[-5, 2, 7]}
        intensity={isLight ? 0.7 : 0.95}
        color="#7DD3FC"
      />

      {/* Subtle cursor-tracking specular light across brushed titanium panels */}
      <pointLight
        ref={pointerLightRef}
        position={[0, 0.3, 2.6]}
        color="#38BDF8"
        intensity={1.6}
        distance={7}
        decay={2}
      />

      <CameraRig store={store} reducedMotion={reducedMotion} />

      <SpatialIDE
        store={store}
        materials={materials}
        portalRef={portalRef}
        ideProps={ideProps}
        onClickPanel={onClickPanel}
      />

      <SectionSculptures
        store={store}
        materials={materials}
        reducedMotion={reducedMotion}
      />

      <DemandLoopController store={store} reducedMotion={reducedMotion} />
    </>
  );
}
