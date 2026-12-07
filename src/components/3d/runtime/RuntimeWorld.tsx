import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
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

  useFrame(() => {
    const p = store.getSmoothedProgress();
    const needsFrame =
      (!reducedMotion &&
        (p < 0.998 || store.hasActiveSectionAnchor())) ||
      store.isCameraAnimating() ||
      store.isHoverAnimating() ||
      store.hasActiveSectionPulse();

    if (needsFrame) {
      invalidate();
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
  const firstFrameFiredRef = useRef(false);
  const pointerLightRef = useRef<THREE.PointLight>(null);
  const materials = useMemo(() => createRuntimeMaterialSet(), []);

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
      <color attach="background" args={["#08090C"]} />

      <RuntimeEnvironment />

      <hemisphereLight args={["#dbeafe", "#08090C", 0.55]} />
      <ambientLight intensity={0.42} />
      <directionalLight position={[5, 8, 9]} intensity={1.85} color="#F8FAFC" />
      <directionalLight position={[-6, 3, -4]} intensity={0.9} color="#7DD3FC" />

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
