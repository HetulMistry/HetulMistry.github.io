import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { RuntimeStore } from "../runtimeStore";
import { sampleZoomCameraState } from "./CameraPath";

interface CameraRigProps {
  store: RuntimeStore;
  reducedMotion: boolean;
}

const tempPos = new THREE.Vector3();
const tempTarget = new THREE.Vector3();
const tempRight = new THREE.Vector3();
const tempUp = new THREE.Vector3(0, 1, 0);
const tempForward = new THREE.Vector3();

function applyPerspectiveFov(cam: THREE.Camera, fov: number) {
  if (cam instanceof THREE.PerspectiveCamera) {
    Object.assign(cam, { fov });
    cam.updateProjectionMatrix();
  }
}

export function CameraRig({ store, reducedMotion }: CameraRigProps) {
  const { camera, size } = useThree();
  const cameraRef = useRef<THREE.Camera>(camera);
  const initializedRef = useRef(false);
  const currentPosRef = useRef(new THREE.Vector3(-2.65, 0.32, 7.45));
  const currentTargetRef = useRef(new THREE.Vector3(-2.28, 0.04, 0.0));
  const pointerSmoothRef = useRef({ x: 0, y: 0 });
  const currentFovRef = useRef(40);

  useEffect(() => {
    cameraRef.current = camera;
  }, [camera]);

  useFrame((_state, delta) => {
    const cam = cameraRef.current;
    const dt = Math.min(delta, 0.05);

    if (!initializedRef.current) {
      const target = store.getTargetProgress();
      store.setSmoothedProgress(target);
      const initialFov = sampleZoomCameraState(
        target,
        size.width,
        size.height,
        currentPosRef.current,
        currentTargetRef.current,
      );
      currentFovRef.current = initialFov;
      cam.position.copy(currentPosRef.current);
      cam.lookAt(currentTargetRef.current);
      applyPerspectiveFov(cam, initialFov);
      initializedRef.current = true;
      return;
    }

    const scrollDamp = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
    const smoothed = THREE.MathUtils.lerp(
      store.getSmoothedProgress(),
      store.getTargetProgress(),
      scrollDamp,
    );
    store.setSmoothedProgress(smoothed);

    const desiredFov = sampleZoomCameraState(
      smoothed,
      size.width,
      size.height,
      tempPos,
      tempTarget,
    );

    const pointer = store.getPointer();
    const pointerDamp = reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt);
    pointerSmoothRef.current.x = THREE.MathUtils.lerp(
      pointerSmoothRef.current.x,
      pointer.x,
      pointerDamp,
    );
    pointerSmoothRef.current.y = THREE.MathUtils.lerp(
      pointerSmoothRef.current.y,
      pointer.y,
      pointerDamp,
    );

    if (!reducedMotion) {
      const parallaxFactor = 1 - THREE.MathUtils.smoothstep(smoothed, 0.3, 0.82);
      if (parallaxFactor > 0.001) {
        tempForward.subVectors(tempTarget, tempPos).normalize();
        tempRight.crossVectors(tempForward, tempUp).normalize();

        const parallaxScale = 0.22 * parallaxFactor;
        tempPos.addScaledVector(
          tempRight,
          pointerSmoothRef.current.x * parallaxScale,
        );
        tempPos.y += -pointerSmoothRef.current.y * parallaxScale * 0.65;
        tempTarget.addScaledVector(
          tempRight,
          pointerSmoothRef.current.x * parallaxScale * 0.3,
        );
        tempTarget.y += -pointerSmoothRef.current.y * parallaxScale * 0.2;
      }
    }

    const camDamp = reducedMotion ? 1 : 1 - Math.exp(-11 * dt);
    currentPosRef.current.lerp(tempPos, camDamp);
    currentTargetRef.current.lerp(tempTarget, camDamp);
    currentFovRef.current = THREE.MathUtils.lerp(
      currentFovRef.current,
      desiredFov,
      camDamp,
    );

    const isMoving =
      Math.abs(smoothed - store.getTargetProgress()) > 0.0005 ||
      currentPosRef.current.distanceToSquared(tempPos) > 1e-7 ||
      currentTargetRef.current.distanceToSquared(tempTarget) > 1e-7 ||
      Math.abs(pointerSmoothRef.current.x - pointer.x) > 0.001 ||
      Math.abs(pointerSmoothRef.current.y - pointer.y) > 0.001;
    store.setCameraAnimating(isMoving);

    cam.position.copy(currentPosRef.current);
    cam.lookAt(currentTargetRef.current);

    if (
      cam instanceof THREE.PerspectiveCamera &&
      Math.abs(cam.fov - currentFovRef.current) > 0.02
    ) {
      applyPerspectiveFov(cam, currentFovRef.current);
    }
  });

  return null;
}
