import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ArrowDownRight } from "lucide-react";
import * as THREE from "three";
import {
  IdeTerminal,
  type TerminalCommandRequest,
  type WorkspaceFileId,
} from "@/components/IdeTerminal";
import {
  IdeEditorPanel,
  IdeExplorerPanel,
  IdeHeaderPanel,
  IdeStatusPanel,
} from "@/components/PortfolioIDE";
import type { ActivityCommit } from "@/hooks/useActivityData";
import { MotionProvider } from "@/lib/motion";
import { resolveIdeSize, useIdeSize } from "@/lib/ideSize";
import { IDE_DISTANCE_FACTOR } from "../camera/CameraPath";
import type { RuntimeMaterialSet } from "../materials/runtimeMaterials";
import type { RuntimeStore } from "../runtimeStore";
import { SpatialPanelHtml } from "./SpatialPanelHtml";

export type HeroPanelKind = "header" | "explorer" | "editor" | "terminal" | "status";

const PANEL_KINDS: readonly HeroPanelKind[] = [
  "header",
  "explorer",
  "editor",
  "terminal",
  "status",
];

export interface SpatialIDEContentProps {
  activeFile: WorkspaceFileId;
  openTabs: WorkspaceFileId[];
  terminalOpen: boolean;
  externalCommand: TerminalCommandRequest | null;
  activityData: Record<string, ActivityCommit[]>;
  activityLoading: boolean;
  onOpenFile: (fileId: WorkspaceFileId) => void;
  onCloseTab: (fileId: WorkspaceFileId) => void;
  onToggleTerminal: () => void;
  onSearchClick: () => void;
  onScrollTop: () => void;
}

interface SpatialIDEProps {
  store: RuntimeStore;
  materials: RuntimeMaterialSet;
  portalRef: React.RefObject<HTMLDivElement | null>;
  ideProps: SpatialIDEContentProps;
  onClickPanel: (panel: HeroPanelKind) => void;
}

const PANEL_BADGES: Record<
  HeroPanelKind,
  { tag: string; title: string; accent: string }
> = {
  header: {
    tag: "01 / TABS",
    title: "Switch buffers & open Command Palette",
    accent: "#38BDF8",
  },
  explorer: {
    tag: "02 / EXPLORER",
    title: "Browse profile, skills & projects",
    accent: "#A78BFA",
  },
  editor: {
    tag: "03 / WORKSPACE",
    title: "Click to enter interactive IDE",
    accent: "#38BDF8",
  },
  terminal: {
    tag: "04 / SHELL",
    title: "Click to launch custom terminal",
    accent: "#34D399",
  },
  status: {
    tag: "05 / STATUS",
    title: "Branch & workspace telemetry",
    accent: "#F59E0B",
  },
};

const tempVec = new THREE.Vector3();
const dummy = new THREE.Object3D();

/**
 * Five separate real DOM/React IDE panels rendered inside Three.js via SpatialPanelHtml,
 * surrounded by multi-depth IDE-relevant parallax elements (foreground corner brackets,
 * background structural rails/fins, and curved inter-panel data conduits).
 * - In Hero: hovering any panel lifts and illuminates it; clicking transitions into #projects.
 * - On scroll: panels and brackets converge seamlessly into one unified 1:1 IDE section.
 */
export const SpatialIDE = memo(function SpatialIDE({
  store,
  materials,
  portalRef,
  ideProps,
  onClickPanel,
}: SpatialIDEProps) {
  const { size, invalidate } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const frameRef = useRef<THREE.Group>(null);
  const bgParallaxRef = useRef<THREE.Group>(null);
  const fgBracketsRef = useRef<THREE.Group>(null);
  const conduitsGroupRef = useRef<THREE.Group>(null);
  const pulseInstancesRef = useRef<THREE.InstancedMesh>(null);

  const headerRef = useRef<THREE.Group>(null);
  const explorerRef = useRef<THREE.Group>(null);
  const editorRef = useRef<THREE.Group>(null);
  const terminalRef = useRef<THREE.Group>(null);
  const statusRef = useRef<THREE.Group>(null);

  const overlayRef = useRef(true);
  const hoveredRef = useRef<HeroPanelKind | null>(null);
  const hoverAmountsRef = useRef<Record<HeroPanelKind, number>>({
    header: 0,
    explorer: 0,
    editor: 0,
    terminal: 0,
    status: 0,
  });

  // Exact pixel layout matching `#projects-ide-slot` (`max-w-7xl px-6` = 1232px max)
  const userSize = useIdeSize();
  const { w: domW, h: domH } = resolveIdeSize(userSize, size.width, size.height);
  const headerH = 82;
  const statusH = 30;
  const explorerW = 244;
  const middleH = domH - headerH - statusH;
  const terminalH = ideProps.terminalOpen ? 196 : 34;
  const editorH = middleH - terminalH;
  const rightW = domW - explorerW;

  const scale = IDE_DISTANCE_FACTOR / 400;
  const worldW = domW * scale;
  const worldH = domH * scale;

  // Joined panel centers in world units (memoized so hover updates never rebuild geometry)
  const { headerPos, statusPos, explorerPos, editorPos, terminalPos } = useMemo(
    () => ({
      headerPos: [0, (domH / 2 - headerH / 2) * scale] as [number, number],
      statusPos: [0, (-domH / 2 + statusH / 2) * scale] as [number, number],
      explorerPos: [
        (-domW / 2 + explorerW / 2) * scale,
        (domH / 2 - headerH - middleH / 2) * scale,
      ] as [number, number],
      editorPos: [
        (explorerW / 2) * scale,
        (domH / 2 - headerH - editorH / 2) * scale,
      ] as [number, number],
      terminalPos: [
        (explorerW / 2) * scale,
        (-domH / 2 + statusH + terminalH / 2) * scale,
      ] as [number, number],
    }),
    [domW, domH, editorH, explorerW, headerH, middleH, scale, statusH, terminalH],
  );

  // Curved dependency conduits linking floating panels in Hero space
  const { conduits, pulseGeo, frameEdgesGeo, finEdgesGeo } = useMemo(() => {
    const makeLink = (pts: [number, number, number][]) => {
      const curve = new THREE.CatmullRomCurve3(
        pts.map((p) => new THREE.Vector3(...p)),
      );
      return {
        curve,
        geometry: new THREE.TubeGeometry(curve, 28, 0.008, 6, false),
      };
    };

    const list = [
      makeLink([
        [explorerPos[0] - 0.15, explorerPos[1] + 0.15, 0.32],
        [-0.35, 0.45, 0.08],
        [editorPos[0] - 0.1, editorPos[1] + 0.25, 0.12],
      ]),
      makeLink([
        [editorPos[0], editorPos[1] - 0.25, 0.14],
        [0.15, -0.45, 0.35],
        [terminalPos[0], terminalPos[1] + 0.1, 0.52],
      ]),
      makeLink([
        [headerPos[0] - 0.5, headerPos[1] + 0.3, 0.24],
        [-0.65, 0.65, 0.15],
        [explorerPos[0] - 0.2, explorerPos[1] + 0.35, 0.38],
      ]),
    ];

    return {
      conduits: list,
      pulseGeo: new THREE.OctahedronGeometry(0.026, 0),
      frameEdgesGeo: new THREE.EdgesGeometry(
        new THREE.BoxGeometry(worldW + 0.08, worldH + 0.08, 0.06),
        24,
      ),
      finEdgesGeo: new THREE.EdgesGeometry(
        new THREE.BoxGeometry(0.95, 0.52, 0.03),
        24,
      ),
    };
  }, [
    editorPos,
    explorerPos,
    headerPos,
    terminalPos,
    worldH,
    worldW,
  ]);

  useEffect(() => {
    return () => {
      conduits.forEach((c) => c.geometry.dispose());
      pulseGeo.dispose();
      frameEdgesGeo.dispose();
      finEdgesGeo.dispose();
    };
  }, [conduits, pulseGeo, frameEdgesGeo, finEdgesGeo]);

  // Trigger a demand render frame when IDE dimensions or terminal open state change
  useEffect(() => {
    invalidate();
  }, [domW, domH, ideProps.terminalOpen, invalidate]);

  const handlePanelHover = useCallback(
    (panel: HeroPanelKind | null) => {
      if (hoveredRef.current === panel) return;
      hoveredRef.current = panel;
      store.setHoverAnimating(true);
      store.requestRender();
    },
    [store],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = store.getSmoothedProgress();
    const shouldLockHero = p < 0.86;
    if (shouldLockHero !== overlayRef.current) {
      overlayRef.current = shouldLockHero;
      portalRef.current?.setAttribute(
        "data-hero-overlay",
        shouldLockHero ? "true" : "false",
      );
      window.dispatchEvent(
        new CustomEvent("runtime:ide-docked", {
          detail: { docked: !shouldLockHero },
        }),
      );
      if (!shouldLockHero && hoveredRef.current !== null) {
        hoveredRef.current = null;
      }
    }

    const t = state.clock.getElapsedTime();
    const joinT = THREE.MathUtils.smoothstep(p, 0.04, 0.82);
    const spread = 1 - joinT;
    const pointer = store.getPointer();
    const slot = store.getProjectsSlot();

    // Smooth per-panel hover lift factors without causing React re-renders
    const hoverDamp = 1 - Math.exp(-11 * dt);
    const hoverAmts = hoverAmountsRef.current;
    let hoverStillDamping = false;
    for (let i = 0; i < PANEL_KINDS.length; i++) {
      const k = PANEL_KINDS[i];
      const target = shouldLockHero && hoveredRef.current === k ? 1 : 0;
      const next = THREE.MathUtils.lerp(hoverAmts[k], target, hoverDamp);
      hoverAmts[k] = Math.abs(next - target) < 0.002 ? target : next;
      if (hoverAmts[k] !== target) {
        hoverStillDamping = true;
      }
    }
    store.setHoverAnimating(hoverStillDamping);

    if (rootRef.current) {
      rootRef.current.visible = slot.active;
      const slotFollow = THREE.MathUtils.smoothstep(p, 0.35, 0.92);
      rootRef.current.position.set(
        THREE.MathUtils.lerp(0, slot.x, slotFollow),
        THREE.MathUtils.lerp(0, slot.y, slotFollow) +
        Math.sin(t * 0.85) * 0.025 * spread,
        0,
      );
    }

    // Background parallax architectural layer moves slower / opposite pointer
    if (bgParallaxRef.current) {
      bgParallaxRef.current.visible = spread > 0.04;
      if (bgParallaxRef.current.visible) {
        bgParallaxRef.current.position.x = -pointer.x * 0.24 * spread;
        bgParallaxRef.current.position.y = pointer.y * 0.16 * spread;
        bgParallaxRef.current.scale.setScalar(0.9 + spread * 0.1);
      }
    }

    // Foreground corner aperture brackets move stronger with pointer for depth, then dock onto frame
    if (fgBracketsRef.current) {
      fgBracketsRef.current.position.x = pointer.x * 0.16 * spread;
      fgBracketsRef.current.position.y = -pointer.y * 0.12 * spread;
      fgBracketsRef.current.position.z = 0.72 * spread + 0.02;
      const bracketScale = 1 + spread * 0.16;
      fgBracketsRef.current.scale.set(bracketScale, bracketScale, 1);
    }

    // Inter-panel data conduits & pulses visible while panels float apart
    if (conduitsGroupRef.current) {
      conduitsGroupRef.current.visible = spread > 0.12;
      if (pulseInstancesRef.current && conduitsGroupRef.current.visible) {
        for (let i = 0; i < 6; i++) {
          const conduit = conduits[i % conduits.length];
          const phase = (t * 0.35 + i * 0.42) % 1;
          conduit.curve.getPoint(phase, tempVec);
          dummy.position.copy(tempVec);
          dummy.rotation.set(t * 1.8, t * 1.2, 0);
          dummy.scale.setScalar(0.85 + spread * 0.35);
          dummy.updateMatrix();
          pulseInstancesRef.current.setMatrixAt(i, dummy.matrix);
        }
        pulseInstancesRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (frameRef.current) {
      frameRef.current.position.z = -0.06 - spread * 0.36;
      frameRef.current.scale.setScalar(0.92 + joinT * 0.08);
    }

    // Panel 1: Header (Title Bar + Open Tabs)
    if (headerRef.current) {
      const h = hoverAmts.header;
      headerRef.current.position.set(
        headerPos[0] + pointer.x * 0.05 * spread,
        headerPos[1] + spread * 0.42 + Math.sin(t * 0.9 + 0.4) * 0.03 * spread + h * 0.03,
        spread * 0.28 + h * 0.16,
      );
      headerRef.current.rotation.set(
        spread * 0.16 * (1 - h * 0.4),
        pointer.x * 0.04 * h,
        spread * -0.02,
      );
    }

    // Panel 2: File Explorer
    if (explorerRef.current) {
      const h = hoverAmts.explorer;
      explorerRef.current.position.set(
        explorerPos[0] - spread * 0.52 - h * 0.04 + pointer.x * 0.06 * spread,
        explorerPos[1] + spread * 0.12 + Math.sin(t * 0.95 + 1.3) * 0.04 * spread,
        spread * 0.46 + h * 0.18,
      );
      explorerRef.current.rotation.set(
        spread * -0.05,
        spread * 0.24 * (1 - h * 0.35),
        spread * 0.04,
      );
    }

    // Panel 3: Active Editor
    if (editorRef.current) {
      const h = hoverAmts.editor;
      editorRef.current.position.set(
        editorPos[0] + spread * 0.06 + pointer.x * 0.04 * spread,
        editorPos[1] + Math.sin(t * 0.85 + 2.1) * 0.03 * spread,
        spread * 0.14 + h * 0.16,
      );
      editorRef.current.rotation.set(
        spread * 0.04 - pointer.y * 0.03 * h,
        spread * -0.08 * (1 - h * 0.45) + pointer.x * 0.04 * h,
        0,
      );
    }

    // Panel 4: Interactive Terminal
    if (terminalRef.current) {
      const h = hoverAmts.terminal;
      terminalRef.current.position.set(
        terminalPos[0] + spread * 0.12 + pointer.x * 0.07 * spread,
        terminalPos[1] - spread * 0.36 + Math.sin(t * 0.9 + 2.9) * 0.035 * spread + h * 0.02,
        spread * 0.58 + h * 0.2,
      );
      terminalRef.current.rotation.set(
        spread * -0.24 * (1 - h * 0.45),
        spread * 0.05,
        0,
      );
    }

    // Panel 5: Status Bar
    if (statusRef.current) {
      const h = hoverAmts.status;
      statusRef.current.position.set(
        statusPos[0] + pointer.x * 0.08 * spread,
        statusPos[1] - spread * 0.54,
        spread * 0.72 + h * 0.14,
      );
      statusRef.current.rotation.set(spread * -0.18 * (1 - h * 0.4), 0, 0);
    }
  });

  const renderHoverOverlay = (panel: HeroPanelKind, showPrimaryCta = false) => {
    const meta = PANEL_BADGES[panel];

    return (
      <button
        type="button"
        onClick={() => onClickPanel(panel)}
        onMouseEnter={() => handlePanelHover(panel)}
        onMouseLeave={() => handlePanelHover(null)}
        aria-label={`${meta.tag}: ${meta.title}`}
        style={
          {
            pointerEvents: "auto",
            "--panel-accent": meta.accent,
          } as React.CSSProperties
        }
        className="spatial-hero-overlay group absolute inset-0 z-30 flex cursor-pointer flex-col justify-between border border-white/8 bg-transparent p-3 transition-colors duration-200 hover:border-(--panel-accent) hover:bg-sky-400/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
      >
        <div
          className="inline-flex w-fit items-center gap-2 rounded border bg-[#090d15]/95 px-2 py-1 font-mono text-[10px] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{
            borderColor: `${meta.accent}66`,
            color: meta.accent,
          }}
        >
          <span className="font-semibold">{meta.tag}</span>
          <span className="text-slate-300">{meta.title}</span>
        </div>

        {showPrimaryCta && (
          <div className="flex justify-end">
            <span className="inline-flex items-center gap-2 rounded-md border border-sky-400/40 bg-[#090d15]/95 px-3.5 py-2 font-mono text-xs font-medium text-sky-300 shadow-lg transition-colors group-hover:border-sky-300 group-hover:bg-[#0d1422] group-hover:text-white">
              <span>Click any panel to enter IDE</span>
              <ArrowDownRight
                size={14}
                className="transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5"
              />
            </span>
          </div>
        )}
      </button>
    );
  };

  return (
    <group ref={rootRef} position={[0, 0, 0]}>
      {/* Background Architectural Parallax Layer (deep behind panels in Hero) */}
      <group ref={bgParallaxRef} position={[0, 0, -1.15]}>
        {/* Vertical structural indentation guide rails */}
        {[-1.55, -0.55, 0.55, 1.55].map((x, idx) => (
          <mesh key={idx} position={[x, 0, -0.25]} material={materials.slateFrame}>
            <boxGeometry args={[0.012, worldH * 1.45, 0.012]} />
          </mesh>
        ))}

        {/* Flanking suspended telemetry fins */}
        <group position={[-2.08, 0.72, -0.15]} rotation={[0, 0.28, 0.04]}>
          <mesh material={materials.obsidian}>
            <boxGeometry args={[0.95, 0.52, 0.03]} />
          </mesh>
          <lineSegments geometry={finEdgesGeo} material={materials.subtleWire} />
          <mesh position={[-0.45, 0, 0.02]} material={materials.purpleEmissive}>
            <boxGeometry args={[0.018, 0.36, 0.01]} />
          </mesh>
        </group>

        <group position={[2.02, -0.62, -0.25]} rotation={[0, -0.32, -0.04]}>
          <mesh material={materials.obsidian}>
            <boxGeometry args={[0.95, 0.52, 0.03]} />
          </mesh>
          <lineSegments geometry={finEdgesGeo} material={materials.subtleWire} />
          <mesh position={[0.45, 0, 0.02]} material={materials.greenEmissive}>
            <boxGeometry args={[0.018, 0.36, 0.01]} />
          </mesh>
        </group>

        <group position={[1.85, 0.92, -0.45]} rotation={[0.08, -0.22, 0]}>
          <mesh material={materials.graphite}>
            <boxGeometry args={[0.95, 0.52, 0.03]} />
          </mesh>
          <lineSegments geometry={finEdgesGeo} material={materials.subtleWire} />
          <mesh position={[0, 0.24, 0.02]} material={materials.amberEmissive}>
            <boxGeometry args={[0.55, 0.014, 0.01]} />
          </mesh>
        </group>
      </group>

      {/* Inter-panel Data Conduits & Traveling Signal Pulses */}
      <group ref={conduitsGroupRef}>
        {conduits.map((c, idx) => (
          <mesh key={idx} geometry={c.geometry}>
            <meshBasicMaterial color="#38BDF8" transparent opacity={0.28} />
          </mesh>
        ))}
        <instancedMesh
          ref={pulseInstancesRef}
          args={[pulseGeo, materials.cyanEmissive, 6]}
        />
      </group>

      {/* Foreground Parallax Corner Aperture Brackets */}
      <group ref={fgBracketsRef}>
        {[
          [-worldW * 0.5 - 0.04, worldH * 0.5 + 0.04],
          [worldW * 0.5 + 0.04, worldH * 0.5 + 0.04],
          [-worldW * 0.5 - 0.04, -worldH * 0.5 - 0.04],
          [worldW * 0.5 + 0.04, -worldH * 0.5 - 0.04],
        ].map(([x, y], idx) => (
          <group key={idx} position={[x, y, 0]}>
            <mesh
              position={[x < 0 ? 0.11 : -0.11, 0, 0]}
              material={materials.cyanEmissive}
            >
              <boxGeometry args={[0.22, 0.016, 0.02]} />
            </mesh>
            <mesh
              position={[0, y < 0 ? 0.11 : -0.11, 0]}
              material={materials.cyanEmissive}
            >
              <boxGeometry args={[0.016, 0.22, 0.02]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Unified 3D Obsidian & Titanium Backing Frame */}
      <group ref={frameRef}>
        <mesh
          position={[0, 0, -0.025]}
          material={materials.obsidian}
          onClick={(e) => {
            if (overlayRef.current) {
              e.stopPropagation();
              onClickPanel("editor");
            }
          }}
        >
          <boxGeometry args={[worldW + 0.08, worldH + 0.08, 0.05]} />
        </mesh>
        <lineSegments
          position={[0, 0, -0.025]}
          geometry={frameEdgesGeo}
          material={materials.subtleWire}
        />
      </group>

      {/* PANEL 1: Title Bar & Tabs */}
      <group ref={headerRef}>
        <mesh position={[0, 0, -0.018]} material={materials.graphite}>
          <boxGeometry args={[domW * scale, headerH * scale, 0.032]} />
        </mesh>
        <SpatialPanelHtml
          position={[0, 0, 0.002]}
          distanceFactor={IDE_DISTANCE_FACTOR}
          portal={portalRef}
          zIndexRange={[20, 1]}
          pointerEvents="none"
        >
          <div
            style={{
              width: `${domW}px`,
              height: `${headerH}px`,
              contain: "layout style paint",
            }}
            className="relative overflow-hidden rounded-t-xl border border-b-0 border-white/12"
          >
            <div className="spatial-ide-panel-body h-full w-full">
              <IdeHeaderPanel
                activeFile={ideProps.activeFile}
                openTabs={ideProps.openTabs}
                terminalOpen={ideProps.terminalOpen}
                onOpenFile={ideProps.onOpenFile}
                onCloseTab={ideProps.onCloseTab}
                onToggleTerminal={ideProps.onToggleTerminal}
                onSearchClick={ideProps.onSearchClick}
              />
            </div>
            {renderHoverOverlay("header")}
          </div>
        </SpatialPanelHtml>
      </group>

      {/* PANEL 2: File Explorer Sidebar */}
      <group ref={explorerRef}>
        <mesh position={[0, 0, -0.018]} material={materials.graphite}>
          <boxGeometry args={[explorerW * scale, middleH * scale, 0.032]} />
        </mesh>
        <SpatialPanelHtml
          position={[0, 0, 0.002]}
          distanceFactor={IDE_DISTANCE_FACTOR}
          portal={portalRef}
          zIndexRange={[20, 1]}
          pointerEvents="none"
        >
          <div
            style={{
              width: `${explorerW}px`,
              height: `${middleH}px`,
              contain: "layout style paint",
            }}
            className="relative overflow-hidden border-l border-white/12"
          >
            <div className="spatial-ide-panel-body h-full w-full">
              <IdeExplorerPanel
                activeFile={ideProps.activeFile}
                onOpenFile={ideProps.onOpenFile}
              />
            </div>
            {renderHoverOverlay("explorer")}
          </div>
        </SpatialPanelHtml>
      </group>

      {/* PANEL 3: Main Editor Canvas */}
      <group ref={editorRef}>
        <mesh position={[0, 0, -0.018]} material={materials.graphite}>
          <boxGeometry args={[rightW * scale, editorH * scale, 0.032]} />
        </mesh>
        <SpatialPanelHtml
          position={[0, 0, 0.002]}
          distanceFactor={IDE_DISTANCE_FACTOR}
          portal={portalRef}
          zIndexRange={[20, 1]}
          pointerEvents="none"
        >
          <MotionProvider>
            <div
              style={{
                width: `${rightW}px`,
                height: `${editorH}px`,
                contain: "layout style paint",
              }}
              className="relative overflow-hidden border-r border-white/12"
            >
              <div className="spatial-ide-panel-body h-full w-full">
                <IdeEditorPanel
                  activeFile={ideProps.activeFile}
                  activityData={ideProps.activityData}
                  isLoading={ideProps.activityLoading}
                  deferPreview
                  browserOpen={ideProps.openTabs.includes("browser")}
                />
              </div>
              {renderHoverOverlay("editor", true)}
            </div>
          </MotionProvider>
        </SpatialPanelHtml>
      </group>

      {/* PANEL 4: Interactive Custom Terminal */}
      <group ref={terminalRef}>
        <mesh position={[0, 0, -0.018]} material={materials.obsidian}>
          <boxGeometry args={[rightW * scale, terminalH * scale, 0.032]} />
        </mesh>
        <SpatialPanelHtml
          position={[0, 0, 0.002]}
          distanceFactor={IDE_DISTANCE_FACTOR}
          portal={portalRef}
          zIndexRange={[20, 1]}
          pointerEvents="none"
        >
          <div
            style={{
              width: `${rightW}px`,
              height: `${terminalH}px`,
              contain: "layout style paint",
            }}
            className="relative overflow-hidden border-r border-white/12 bg-[#070a10]"
          >
            <div className="spatial-ide-panel-body h-full w-full">
              <IdeTerminal
                isOpen={ideProps.terminalOpen}
                onToggleOpen={ideProps.onToggleTerminal}
                activeFile={ideProps.activeFile}
                onOpenFile={ideProps.onOpenFile}
                activityData={ideProps.activityData}
                externalCommand={ideProps.externalCommand}
                onScrollTop={ideProps.onScrollTop}
              />
            </div>
            {renderHoverOverlay("terminal")}
          </div>
        </SpatialPanelHtml>
      </group>

      {/* PANEL 5: Status Bar */}
      <group ref={statusRef}>
        <mesh position={[0, 0, -0.014]} material={materials.titanium}>
          <boxGeometry args={[domW * scale, statusH * scale, 0.025]} />
        </mesh>
        <SpatialPanelHtml
          position={[0, 0, 0.002]}
          distanceFactor={IDE_DISTANCE_FACTOR}
          portal={portalRef}
          zIndexRange={[20, 1]}
          pointerEvents="none"
        >
          <div
            style={{
              width: `${domW}px`,
              height: `${statusH}px`,
              contain: "layout style paint",
            }}
            className="relative overflow-hidden rounded-b-xl border border-t-0 border-white/12"
          >
            <div className="spatial-ide-panel-body h-full w-full">
              <IdeStatusPanel
                activeFile={ideProps.activeFile}
                terminalOpen={ideProps.terminalOpen}
                onToggleTerminal={ideProps.onToggleTerminal}
              />
            </div>
            {renderHoverOverlay("status")}
          </div>
        </SpatialPanelHtml>
      </group>
    </group>
  );
});
