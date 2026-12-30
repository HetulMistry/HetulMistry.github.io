import * as React from "react";
import * as ReactDOM from "react-dom/client";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const epsilon = (value: number) => (Math.abs(value) < 1e-10 ? 0 : value);

function getCSSMatrix(
  matrix: THREE.Matrix4,
  multipliers: readonly number[],
  prepend = "",
): string {
  let matrix3d = "matrix3d(";
  const el = matrix.elements;
  for (let i = 0; i < 16; i++) {
    matrix3d += `${epsilon(multipliers[i] * el[i])}${i !== 15 ? "," : ")"}`;
  }
  return prepend + matrix3d;
}

const CAMERA_MULTIPLIERS = [
  1, -1, 1, 1, 1, -1, 1, 1, 1, -1, 1, 1, 1, -1, 1, 1,
] as const;

function getCameraCSSMatrix(matrix: THREE.Matrix4): string {
  return getCSSMatrix(matrix, CAMERA_MULTIPLIERS);
}

let cachedCamFrameKey = "";
let cachedCameraOuterTransform = "";

function getSharedCameraOuterTransform(
  camera: THREE.Camera,
  fov: number,
  widthHalf: number,
  heightHalf: number,
): string {
  const m = camera.matrixWorldInverse.elements;
  const key = `${fov}|${widthHalf}|${heightHalf}|${m[0]}|${m[5]}|${m[10]}|${m[12]}|${m[13]}|${m[14]}`;
  if (key === cachedCamFrameKey) {
    return cachedCameraOuterTransform;
  }
  cachedCamFrameKey = key;
  const cameraMatrix = getCameraCSSMatrix(camera.matrixWorldInverse);
  cachedCameraOuterTransform = `translateZ(${fov}px)${cameraMatrix}translate(${widthHalf}px,${heightHalf}px)`;
  return cachedCameraOuterTransform;
}

function getObjectCSSMatrix(matrix: THREE.Matrix4, factor: number): string {
  const inv = 1 / factor;
  const negInv = -inv;
  return getCSSMatrix(
    matrix,
    [inv, inv, inv, 1, negInv, negInv, negInv, -1, inv, inv, inv, 1, 1, 1, 1, 1],
    "translate(-50%,-50%)",
  );
}

const vObjectPos = new THREE.Vector3();
const vCameraPos = new THREE.Vector3();
const vDeltaCamObj = new THREE.Vector3();
const vCamDir = new THREE.Vector3();

function computeZIndex(
  obj: THREE.Object3D,
  camera: THREE.Camera,
  zIndexRange: [number, number],
): number {
  vObjectPos.setFromMatrixPosition(obj.matrixWorld);
  vCameraPos.setFromMatrixPosition(camera.matrixWorld);
  const dist = vObjectPos.distanceTo(vCameraPos);
  const far = "far" in camera ? (camera as THREE.PerspectiveCamera).far : 40;
  const near = "near" in camera ? (camera as THREE.PerspectiveCamera).near : 0.1;
  const a = (zIndexRange[1] - zIndexRange[0]) / (far - near);
  const b = zIndexRange[1] - a * far;
  return Math.round(a * dist + b);
}

function isObjectBehindCamera(obj: THREE.Object3D, camera: THREE.Camera): boolean {
  vObjectPos.setFromMatrixPosition(obj.matrixWorld);
  vCameraPos.setFromMatrixPosition(camera.matrixWorld);
  vDeltaCamObj.subVectors(vObjectPos, vCameraPos);
  camera.getWorldDirection(vCamDir);
  return vDeltaCamObj.angleTo(vCamDir) > Math.PI / 2;
}

function PortalMountNotifier({ onCommitted }: { onCommitted: () => void }) {
  React.useLayoutEffect(() => {
    onCommitted();
  }, [onCommitted]);
  return null;
}

interface SpatialPanelHtmlProps {
  children: React.ReactNode;
  position?: [number, number, number];
  distanceFactor: number;
  portal: React.RefObject<HTMLElement | null>;
  zIndexRange?: [number, number];
  pointerEvents?: "auto" | "none";
  active?: boolean;
}

/**
 * High-performance CSS3D HTML plane for SpatialIDE.
 * Avoids per-frame width/height/perspective style mutations and unnecessary
 * React root re-renders so CSS3D updates stay strictly compositor-bound.
 */
export function SpatialPanelHtml({
  children,
  position,
  distanceFactor,
  portal,
  zIndexRange = [20, 1],
  pointerEvents = "auto",
  active = true,
}: SpatialPanelHtmlProps) {
  const { camera, size, gl, events, invalidate } = useThree();
  const elRef = React.useRef<HTMLDivElement | null>(null);
  const rootRef = React.useRef<ReactDOM.Root | null>(null);
  const groupRef = React.useRef<THREE.Group>(null);
  const transformOuterRef = React.useRef<HTMLDivElement>(null);
  const transformInnerRef = React.useRef<HTMLDivElement>(null);

  const lastWidthRef = React.useRef(-1);
  const lastHeightRef = React.useRef(-1);
  const lastPerspectiveRef = React.useRef("");
  const lastZIndexRef = React.useRef("");
  const lastOuterTransformRef = React.useRef("");
  const lastInnerTransformRef = React.useRef("");
  const visibleRef = React.useRef(true);
  const activeRef = React.useRef(active);

  React.useLayoutEffect(() => {
    activeRef.current = active;
  }, [active]);

  React.useLayoutEffect(() => {
    const target =
      portal.current ||
      (events.connected as HTMLElement | null) ||
      gl.domElement.parentNode;

    if (!groupRef.current || !target) return;

    const container = document.createElement("div");
    container.style.cssText =
      // clip, not hidden: a hidden box still scrolls when an input inside it takes focus.
      "position:absolute;top:0;left:0;pointer-events:none;overflow:clip;";
    elRef.current = container;

    const currentRoot = ReactDOM.createRoot(container);
    rootRef.current = currentRoot;

    lastWidthRef.current = -1;
    lastHeightRef.current = -1;
    lastPerspectiveRef.current = "";
    lastZIndexRef.current = "";
    lastOuterTransformRef.current = "";
    lastInnerTransformRef.current = "";
    visibleRef.current = true;

    target.appendChild(container);

    return () => {
      if (container.parentNode === target) {
        target.removeChild(container);
      }
      elRef.current = null;
      rootRef.current = null;
      currentRoot.unmount();
    };
  }, [portal, events.connected, gl.domElement]);

  const outerStyle = React.useMemo<React.CSSProperties>(
    () => ({
      position: "absolute",
      top: 0,
      left: 0,
      width: size.width,
      height: size.height,
      transformStyle: "preserve-3d",
      pointerEvents: "none",
      willChange: "transform",
    }),
    [size.width, size.height],
  );

  const innerStyle = React.useMemo<React.CSSProperties>(
    () => ({
      position: "absolute",
      pointerEvents,
      willChange: "transform",
    }),
    [pointerEvents],
  );

  const handlePortalCommitted = React.useCallback(() => {
    lastOuterTransformRef.current = "";
    lastInnerTransformRef.current = "";
    invalidate();
  }, [invalidate]);

  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    React.startTransition(() => {
      root.render(
        <div ref={transformOuterRef} style={outerStyle}>
          <div ref={transformInnerRef} style={innerStyle}>
            <PortalMountNotifier onCommitted={handlePortalCommitted} />
            {children}
          </div>
        </div>,
      );
    });
  }, [children, outerStyle, innerStyle, handlePortalCommitted]);

  useFrame(() => {
    const group = groupRef.current;
    const container = elRef.current;
    if (!group || !container || !activeRef.current) return;

    let node: THREE.Object3D | null = group;
    while (node) {
      if (!node.visible) return;
      node = node.parent;
    }

    camera.updateMatrixWorld();
    group.updateWorldMatrix(true, false);

    const isBehind = isObjectBehindCamera(group, camera);
    const nextVisible = !isBehind;
    if (visibleRef.current !== nextVisible) {
      visibleRef.current = nextVisible;
      container.style.display = nextVisible ? "block" : "none";
    }
    if (!nextVisible) return;

    if (lastWidthRef.current !== size.width) {
      lastWidthRef.current = size.width;
      container.style.width = `${size.width}px`;
    }
    if (lastHeightRef.current !== size.height) {
      lastHeightRef.current = size.height;
      container.style.height = `${size.height}px`;
    }

    const widthHalf = size.width / 2;
    const heightHalf = size.height / 2;
    const fov = camera.projectionMatrix.elements[5] * heightHalf;
    const nextPerspective = `${fov}px`;
    if (lastPerspectiveRef.current !== nextPerspective) {
      lastPerspectiveRef.current = nextPerspective;
      container.style.perspective = nextPerspective;
    }

    const nextZ = `${computeZIndex(group, camera, zIndexRange)}`;
    if (lastZIndexRef.current !== nextZ) {
      lastZIndexRef.current = nextZ;
      container.style.zIndex = nextZ;
    }

    if (transformOuterRef.current && transformInnerRef.current) {
      const nextOuter = getSharedCameraOuterTransform(
        camera,
        fov,
        widthHalf,
        heightHalf,
      );
      if (lastOuterTransformRef.current !== nextOuter) {
        lastOuterTransformRef.current = nextOuter;
        transformOuterRef.current.style.transform = nextOuter;
      }

      const nextInner = getObjectCSSMatrix(
        group.matrixWorld,
        1 / (distanceFactor / 400),
      );
      if (lastInnerTransformRef.current !== nextInner) {
        lastInnerTransformRef.current = nextInner;
        transformInnerRef.current.style.transform = nextInner;
      }
    }
  });

  return <group ref={groupRef} position={position} />;
}
