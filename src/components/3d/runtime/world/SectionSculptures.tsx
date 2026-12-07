import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { RuntimeMaterialSet } from "../materials/runtimeMaterials";
import type { RuntimeStore } from "../runtimeStore";

interface SectionSculpturesProps {
  store: RuntimeStore;
  materials: RuntimeMaterialSet;
  reducedMotion: boolean;
}

/**
 * About Section 3D Element: Identity & Commit Telemetry Prism.
 * Compact commit bar telemetry matrix orbiting an illuminated core crystal and
 * dual orbital rings sized cleanly within the `// COMMIT TELEMETRY` anchor.
 */
function AboutSculpture({
  store,
  materials,
  reducedMotion,
}: SectionSculpturesProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Group>(null);
  const barsRef = useRef<(THREE.Mesh | null)[]>([]);
  const hoverLerpRef = useRef(0);

  const coreEdgesGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.115, 0), 12),
    [],
  );

  // 7-day x commit-cadence radial telemetry bars around the prism
  const commitBars = useMemo(
    () => [
      { angle: 0.0, height: 0.11, radius: 0.175, emissive: materials.greenEmissive },
      { angle: 0.9, height: 0.17, radius: 0.175, emissive: materials.cyanEmissive },
      { angle: 1.8, height: 0.08, radius: 0.175, emissive: materials.greenEmissive },
      { angle: 2.7, height: 0.19, radius: 0.175, emissive: materials.greenEmissive },
      { angle: 3.6, height: 0.13, radius: 0.175, emissive: materials.cyanEmissive },
      { angle: 4.5, height: 0.15, radius: 0.175, emissive: materials.greenEmissive },
      { angle: 5.4, height: 0.095, radius: 0.175, emissive: materials.purpleEmissive },
    ],
    [materials],
  );

  useEffect(() => {
    return () => coreEdgesGeo.dispose();
  }, [coreEdgesGeo]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const anchor = store.getSectionAnchor("about");
    groupRef.current.visible = anchor.active;
    if (!anchor.active) return;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const nowSec = performance.now() * 0.001;
    const pointer = store.getPointer();
    const hovered = store.getSectionHovered("about");
    hoverLerpRef.current = THREE.MathUtils.lerp(
      hoverLerpRef.current,
      hovered ? 1 : 0,
      1 - Math.exp(-9 * dt),
    );
    const h = hoverLerpRef.current;

    const pulseAge = Math.max(0, nowSec - store.getSectionPulseTimestamp("about"));
    const pulseBoost = pulseAge < 1.2 ? Math.sin((pulseAge / 1.2) * Math.PI) : 0;

    groupRef.current.position.set(
      anchor.x + (reducedMotion ? 0 : pointer.x * 0.038),
      anchor.y + (reducedMotion ? 0 : -pointer.y * 0.028),
      0.08 + h * 0.12 + pulseBoost * 0.1,
    );
    groupRef.current.rotation.y =
      (reducedMotion ? 0.35 : t * 0.38 + pointer.x * 0.38) + h * 0.55;
    groupRef.current.rotation.x =
      (reducedMotion ? 0.24 : 0.28 - pointer.y * 0.25) + pulseBoost * 0.35;

    if (ringARef.current) {
      ringARef.current.rotation.z = reducedMotion ? 0 : t * 0.5 + h * 0.8;
      ringARef.current.scale.setScalar(1 + h * 0.1 + pulseBoost * 0.14);
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y = reducedMotion ? 0 : -t * 0.42;
      ringBRef.current.scale.setScalar(1 + h * 0.08 + pulseBoost * 0.1);
    }
    if (coreRef.current) {
      const s = 1 + h * 0.16 + pulseBoost * 0.22;
      coreRef.current.scale.setScalar(s);
    }
    const bars = barsRef.current;
    for (let i = 0; i < bars.length; i++) {
      const bar = bars[i];
      if (!bar) continue;
      const wave = reducedMotion ? 0 : Math.sin(t * 2.2 + i * 0.9) * 0.18;
      bar.scale.y = 1 + wave + h * 0.32 + pulseBoost * 0.45;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Illuminated glass + crisp cyan wireframe core */}
      <group ref={coreRef}>
        <mesh material={materials.glassPanel}>
          <octahedronGeometry args={[0.115, 0]} />
        </mesh>
        <lineSegments geometry={coreEdgesGeo} material={materials.brightWire} />
        <mesh material={materials.greenEmissive}>
          <octahedronGeometry args={[0.042, 0]} />
        </mesh>
      </group>

      {/* Orbital commit telemetry rings (sized inside 256x176px anchor) */}
      <mesh ref={ringARef} rotation={[Math.PI / 2.8, 0.2, 0]} material={materials.greenEmissive}>
        <torusGeometry args={[0.195, 0.006, 8, 44]} />
      </mesh>
      <mesh ref={ringBRef} rotation={[-Math.PI / 3.4, 0.55, 0]} material={materials.cyanEmissive}>
        <torusGeometry args={[0.23, 0.005, 8, 44]} />
      </mesh>

      {/* Radial commit frequency columns */}
      {commitBars.map((bar, i) => (
        <mesh
          key={i}
          ref={(el) => {
            barsRef.current[i] = el;
          }}
          position={[
            Math.cos(bar.angle) * bar.radius,
            0,
            Math.sin(bar.angle) * bar.radius,
          ]}
          material={bar.emissive}
        >
          <boxGeometry args={[0.018, bar.height, 0.018]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Skills Section 3D Element: 4-Layer Architectural Stack Matrix.
 * Four stepped translucent/titanium domain planes (#38BDF8, #34D399, #A78BFA, #F59E0B)
 * connected by central structural bus pins that fan apart cleanly on hover & pointer tilt.
 */
function SkillsSculpture({
  store,
  materials,
  reducedMotion,
}: SectionSculpturesProps) {
  const groupRef = useRef<THREE.Group>(null);
  const layersRef = useRef<(THREE.Group | null)[]>([]);
  const hoverLerpRef = useRef(0);

  const layerColors = useMemo(
    () => [
      materials.cyanEmissive,
      materials.greenEmissive,
      materials.purpleEmissive,
      materials.amberEmissive,
    ],
    [materials],
  );

  const plateEdgesGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.46, 0.025, 0.34), 24),
    [],
  );

  useEffect(() => {
    return () => plateEdgesGeo.dispose();
  }, [plateEdgesGeo]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const anchor = store.getSectionAnchor("skills");
    groupRef.current.visible = anchor.active;
    if (!anchor.active) return;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const nowSec = performance.now() * 0.001;
    const pointer = store.getPointer();
    const hovered = store.getSectionHovered("skills");
    hoverLerpRef.current = THREE.MathUtils.lerp(
      hoverLerpRef.current,
      hovered ? 1 : 0,
      1 - Math.exp(-9 * dt),
    );
    const h = hoverLerpRef.current;

    const pulseAge = Math.max(0, nowSec - store.getSectionPulseTimestamp("skills"));
    const pulseBoost = pulseAge < 1.2 ? Math.sin((pulseAge / 1.2) * Math.PI) : 0;

    groupRef.current.position.set(
      anchor.x + (reducedMotion ? 0 : pointer.x * 0.05),
      anchor.y + (reducedMotion ? 0 : -pointer.y * 0.035),
      0.08 + h * 0.14,
    );
    groupRef.current.rotation.set(
      0.34 - (reducedMotion ? 0 : pointer.y * 0.2),
      -0.52 + (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.15 + pointer.x * 0.3),
      0,
    );

    const spread = 0.095 + h * 0.06 + pulseBoost * 0.08;
    const layers = layersRef.current;
    for (let idx = 0; idx < layers.length; idx++) {
      const layer = layers[idx];
      if (!layer) continue;
      const offset = idx - 1.5;
      layer.position.y = offset * spread;
      layer.rotation.y = reducedMotion
        ? 0
        : Math.sin(t * 0.7 + idx * 0.6) * 0.08 + h * (idx - 1.5) * 0.12;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Central vertical dependency pins */}
      <mesh position={[-0.16, 0, -0.1]} material={materials.slateFrame}>
        <boxGeometry args={[0.014, 0.46, 0.014]} />
      </mesh>
      <mesh position={[0.16, 0, 0.1]} material={materials.slateFrame}>
        <boxGeometry args={[0.014, 0.46, 0.014]} />
      </mesh>

      {[0, 1, 2, 3].map((idx) => (
        <group
          key={idx}
          ref={(el) => {
            layersRef.current[idx] = el;
          }}
        >
          <mesh material={materials.glassPanel}>
            <boxGeometry args={[0.46, 0.025, 0.34]} />
          </mesh>
          <lineSegments geometry={plateEdgesGeo} material={materials.brightWire} />
          <mesh position={[0, 0.015, 0.172]} material={layerColors[idx]}>
            <boxGeometry args={[0.38, 0.008, 0.008]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Contact Section 3D Element: Converged Deployment Relay.
 * Paired architectural titanium pillars bridged by a glowing #38BDF8 / #34D399
 * signal core and concentric orbital ring harmonizing with Contact's CTA grid.
 */
function ContactSculpture({
  store,
  materials,
  reducedMotion,
}: SectionSculpturesProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const hoverLerpRef = useRef(0);

  const pillarEdgesGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.064, 0.25, 0.095), 15),
    [],
  );
  const bridgeEdgesGeo = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.14, 0.044, 0.05), 15),
    [],
  );

  useEffect(() => {
    return () => {
      pillarEdgesGeo.dispose();
      bridgeEdgesGeo.dispose();
    };
  }, [bridgeEdgesGeo, pillarEdgesGeo]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const anchor = store.getSectionAnchor("contact");
    groupRef.current.visible = anchor.active;
    if (!anchor.active) return;

    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const nowSec = performance.now() * 0.001;
    const pointer = store.getPointer();
    const hovered = store.getSectionHovered("contact");
    hoverLerpRef.current = THREE.MathUtils.lerp(
      hoverLerpRef.current,
      hovered ? 1 : 0,
      1 - Math.exp(-9 * dt),
    );
    const h = hoverLerpRef.current;

    const pulseAge = Math.max(0, nowSec - store.getSectionPulseTimestamp("contact"));
    const pulseBoost = pulseAge < 1.2 ? Math.sin((pulseAge / 1.2) * Math.PI) : 0;

    groupRef.current.position.set(
      anchor.x + (reducedMotion ? 0 : pointer.x * 0.034),
      anchor.y + 0.018 + (reducedMotion ? 0 : -pointer.y * 0.022),
      0.08 + h * 0.12,
    );
    groupRef.current.rotation.y =
      (reducedMotion ? 0.24 : t * 0.28 + pointer.x * 0.32) + h * 0.35;
    groupRef.current.rotation.x = reducedMotion
      ? 0.16
      : 0.14 + Math.sin(t * 0.5) * 0.08 - pointer.y * 0.2;

    if (ringRef.current) {
      ringRef.current.rotation.z = reducedMotion ? 0 : t * 0.42;
      ringRef.current.scale.setScalar(1 + h * 0.1 + pulseBoost * 0.14);
    }
    if (beaconRef.current) {
      const s = 1 + Math.sin(t * 2.6) * 0.1 + h * 0.2 + pulseBoost * 0.3;
      beaconRef.current.scale.setScalar(s);
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <group position={[-0.09, 0, 0]}>
        <mesh material={materials.glassPanel}>
          <boxGeometry args={[0.064, 0.25, 0.095]} />
        </mesh>
        <lineSegments geometry={pillarEdgesGeo} material={materials.brightWire} />
        <mesh material={materials.cyanEmissive}>
          <boxGeometry args={[0.008, 0.19, 0.008]} />
        </mesh>
      </group>
      <group position={[0.09, 0, 0]}>
        <mesh material={materials.glassPanel}>
          <boxGeometry args={[0.064, 0.25, 0.095]} />
        </mesh>
        <lineSegments geometry={pillarEdgesGeo} material={materials.brightWire} />
        <mesh material={materials.cyanEmissive}>
          <boxGeometry args={[0.008, 0.19, 0.008]} />
        </mesh>
      </group>
      <group>
        <mesh material={materials.glassPanel}>
          <boxGeometry args={[0.14, 0.044, 0.05]} />
        </mesh>
        <lineSegments geometry={bridgeEdgesGeo} material={materials.brightWire} />
      </group>
      <mesh ref={beaconRef} material={materials.cyanEmissive}>
        <octahedronGeometry args={[0.044, 0]} />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.7, 0.06, 0]} material={materials.greenEmissive}>
        <torusGeometry args={[0.18, 0.0068, 10, 48]} />
      </mesh>
    </group>
  );
}

export function SectionSculptures(props: SectionSculpturesProps) {
  return (
    <>
      <AboutSculpture {...props} />
      <SkillsSculpture {...props} />
      <ContactSculpture {...props} />
    </>
  );
}
