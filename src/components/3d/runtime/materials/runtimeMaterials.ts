import * as THREE from "three";
import type { Theme } from "@/lib/theme";

export interface RuntimeMaterialSet {
  obsidian: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  titanium: THREE.MeshStandardMaterial;
  slateFrame: THREE.MeshStandardMaterial;
  glassPanel: THREE.MeshStandardMaterial;
  cyanEmissive: THREE.MeshBasicMaterial;
  greenEmissive: THREE.MeshBasicMaterial;
  purpleEmissive: THREE.MeshBasicMaterial;
  amberEmissive: THREE.MeshBasicMaterial;
  subtleWire: THREE.LineBasicMaterial;
  brightWire: THREE.LineBasicMaterial;
  applyTheme: (theme: Theme) => void;
  dispose: () => void;
}

const DARK_PALETTE = {
  obsidian: "#242f42",
  obsidianEmissive: "#0f172a",
  graphite: "#3e4e68",
  graphiteEmissive: "#162033",
  titanium: "#8ea3c2",
  titaniumEmissive: "#1e293b",
  slateFrame: "#a8bad3",
  slateEmissive: "#243247",
  glassPanel: "#2d5282",
  glassEmissive: "#0ea5e9",
  cyan: "#38BDF8",
  green: "#34D399",
  purple: "#A78BFA",
  amber: "#F59E0B",
  subtleWire: "#94A3B8",
  subtleWireOpacity: 0.42,
  brightWire: "#7DD3FC",
  brightWireOpacity: 0.85,
} as const;

const LIGHT_PALETTE = {
  obsidian: "#cbd5e1",
  obsidianEmissive: "#94a3b8",
  graphite: "#94a3b8",
  graphiteEmissive: "#64748b",
  titanium: "#64748b",
  titaniumEmissive: "#475569",
  slateFrame: "#475569",
  slateEmissive: "#334155",
  glassPanel: "#7dd3fc",
  glassEmissive: "#0284c7",
  cyan: "#0284C7",
  green: "#059669",
  purple: "#7C3AED",
  amber: "#D97706",
  subtleWire: "#475569",
  subtleWireOpacity: 0.52,
  brightWire: "#0284C7",
  brightWireOpacity: 0.9,
} as const;

export function createRuntimeMaterialSet(
  initialTheme: Theme = "dark",
): RuntimeMaterialSet {
  const obsidian = new THREE.MeshStandardMaterial({
    color: DARK_PALETTE.obsidian,
    emissive: DARK_PALETTE.obsidianEmissive,
    emissiveIntensity: 0.32,
    metalness: 0.24,
    roughness: 0.44,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: DARK_PALETTE.graphite,
    emissive: DARK_PALETTE.graphiteEmissive,
    emissiveIntensity: 0.3,
    metalness: 0.3,
    roughness: 0.34,
  });

  const titanium = new THREE.MeshStandardMaterial({
    color: DARK_PALETTE.titanium,
    emissive: DARK_PALETTE.titaniumEmissive,
    emissiveIntensity: 0.36,
    metalness: 0.38,
    roughness: 0.24,
  });

  const slateFrame = new THREE.MeshStandardMaterial({
    color: DARK_PALETTE.slateFrame,
    emissive: DARK_PALETTE.slateEmissive,
    emissiveIntensity: 0.3,
    metalness: 0.34,
    roughness: 0.26,
  });

  const glassPanel = new THREE.MeshStandardMaterial({
    color: DARK_PALETTE.glassPanel,
    emissive: DARK_PALETTE.glassEmissive,
    emissiveIntensity: 0.22,
    metalness: 0.18,
    roughness: 0.18,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const cyanEmissive = new THREE.MeshBasicMaterial({
    color: DARK_PALETTE.cyan,
    transparent: true,
    opacity: 0.94,
  });

  const greenEmissive = new THREE.MeshBasicMaterial({
    color: DARK_PALETTE.green,
    transparent: true,
    opacity: 0.94,
  });

  const purpleEmissive = new THREE.MeshBasicMaterial({
    color: DARK_PALETTE.purple,
    transparent: true,
    opacity: 0.92,
  });

  const amberEmissive = new THREE.MeshBasicMaterial({
    color: DARK_PALETTE.amber,
    transparent: true,
    opacity: 0.92,
  });

  const subtleWire = new THREE.LineBasicMaterial({
    color: DARK_PALETTE.subtleWire,
    transparent: true,
    opacity: DARK_PALETTE.subtleWireOpacity,
  });

  const brightWire = new THREE.LineBasicMaterial({
    color: DARK_PALETTE.brightWire,
    transparent: true,
    opacity: DARK_PALETTE.brightWireOpacity,
  });

  const applyTheme = (theme: Theme) => {
    const p = theme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
    const isLight = theme === "light";

    obsidian.color.set(p.obsidian);
    obsidian.emissive.set(p.obsidianEmissive);
    obsidian.emissiveIntensity = isLight ? 0.18 : 0.32;

    graphite.color.set(p.graphite);
    graphite.emissive.set(p.graphiteEmissive);
    graphite.emissiveIntensity = isLight ? 0.18 : 0.3;

    titanium.color.set(p.titanium);
    titanium.emissive.set(p.titaniumEmissive);
    titanium.emissiveIntensity = isLight ? 0.2 : 0.36;

    slateFrame.color.set(p.slateFrame);
    slateFrame.emissive.set(p.slateEmissive);
    slateFrame.emissiveIntensity = isLight ? 0.18 : 0.3;

    glassPanel.color.set(p.glassPanel);
    glassPanel.emissive.set(p.glassEmissive);
    glassPanel.emissiveIntensity = isLight ? 0.16 : 0.24;
    glassPanel.opacity = isLight ? 0.22 : 0.28;

    cyanEmissive.color.set(p.cyan);
    greenEmissive.color.set(p.green);
    purpleEmissive.color.set(p.purple);
    amberEmissive.color.set(p.amber);

    subtleWire.color.set(p.subtleWire);
    subtleWire.opacity = p.subtleWireOpacity;

    brightWire.color.set(p.brightWire);
    brightWire.opacity = p.brightWireOpacity;
  };

  applyTheme(initialTheme);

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
    applyTheme,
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
