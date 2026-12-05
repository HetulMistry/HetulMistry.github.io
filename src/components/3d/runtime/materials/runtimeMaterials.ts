import * as THREE from "three";

const PALETTE = {
  cyan: "#38BDF8",
  green: "#34D399",
  purple: "#A78BFA",
  amber: "#F59E0B",
} as const;

export interface RuntimeMaterialSet {
  obsidian: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  titanium: THREE.MeshStandardMaterial;
  slateFrame: THREE.MeshStandardMaterial;
  glassPanel: THREE.MeshPhysicalMaterial;
  cyanEmissive: THREE.MeshBasicMaterial;
  greenEmissive: THREE.MeshBasicMaterial;
  purpleEmissive: THREE.MeshBasicMaterial;
  amberEmissive: THREE.MeshBasicMaterial;
  subtleWire: THREE.LineBasicMaterial;
  brightWire: THREE.LineBasicMaterial;
  dispose: () => void;
}

export function createRuntimeMaterialSet(): RuntimeMaterialSet {
  const obsidian = new THREE.MeshStandardMaterial({
    color: "#121722",
    metalness: 0.48,
    roughness: 0.52,
    envMapIntensity: 0.9,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: "#222936",
    metalness: 0.62,
    roughness: 0.36,
    envMapIntensity: 1.05,
  });

  const titanium = new THREE.MeshStandardMaterial({
    color: "#3d4758",
    metalness: 0.78,
    roughness: 0.26,
    envMapIntensity: 1.25,
  });

  const slateFrame = new THREE.MeshStandardMaterial({
    color: "#526075",
    metalness: 0.7,
    roughness: 0.28,
    envMapIntensity: 1.15,
  });

  const glassPanel = new THREE.MeshPhysicalMaterial({
    color: "#132036",
    metalness: 0.12,
    roughness: 0.14,
    transparent: true,
    opacity: 0.58,
    transmission: 0.2,
    ior: 1.45,
    envMapIntensity: 1.3,
  });

  const cyanEmissive = new THREE.MeshBasicMaterial({
    color: PALETTE.cyan,
    transparent: true,
    opacity: 0.92,
  });

  const greenEmissive = new THREE.MeshBasicMaterial({
    color: PALETTE.green,
    transparent: true,
    opacity: 0.92,
  });

  const purpleEmissive = new THREE.MeshBasicMaterial({
    color: PALETTE.purple,
    transparent: true,
    opacity: 0.9,
  });

  const amberEmissive = new THREE.MeshBasicMaterial({
    color: PALETTE.amber,
    transparent: true,
    opacity: 0.9,
  });

  const subtleWire = new THREE.LineBasicMaterial({
    color: "#64748B",
    transparent: true,
    opacity: 0.25,
  });

  const brightWire = new THREE.LineBasicMaterial({
    color: "#7DD3FC",
    transparent: true,
    opacity: 0.72,
  });

  return {
    obsidian,
    graphite,
    titanium,
    slateFrame,
    glassPanel,
    cyanEmissive,
    greenEmissive,
    purpleEmissive,
    amberEmissive,
    subtleWire,
    brightWire,
    dispose: () => {
      obsidian.dispose();
      graphite.dispose();
      titanium.dispose();
      slateFrame.dispose();
      glassPanel.dispose();
      cyanEmissive.dispose();
      greenEmissive.dispose();
      purpleEmissive.dispose();
      amberEmissive.dispose();
      subtleWire.dispose();
      brightWire.dispose();
    },
  };
}
