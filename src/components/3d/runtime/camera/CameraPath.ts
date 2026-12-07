import * as THREE from "three";

export const IDE_DISTANCE_FACTOR = 1.066;
export const HERO_FOV = 40;

/**
 * Exact camera Z distance where drei <Html transform distanceFactor={1.066}>
 * renders at crisp 1.000 CSS pixel scale for the current viewport height.
 */
export function computeOneToOneCameraZ(
  viewportHeight: number,
  fovDeg = HERO_FOV,
): number {
  const halfHeight = Math.max(300, viewportHeight) / 2;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
  const fovPx = halfHeight / tanHalfFov;
  return fovPx * (IDE_DISTANCE_FACTOR / 400);
}

/**
 * Smooth camera choreography from Hero right-half 3/4 view
 * directly to centered 1:1 docking as floating panels join into the IDE section.
 */
export function sampleZoomCameraState(
  progress: number,
  viewportWidth: number,
  viewportHeight: number,
  outPos: THREE.Vector3,
  outTarget: THREE.Vector3,
): number {
  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const eased = p * p * (3 - 2 * p);

  const zOneToOne = computeOneToOneCameraZ(viewportHeight, HERO_FOV);
  const navOffsetWorldY = 0;

  const aspect = viewportWidth / Math.max(1, viewportHeight);
  // Narrower windows (e.g. 1024x768) back the camera off and pan it left so the
  // floating panels clear the hero copy column instead of sliding under it.
  const narrowness = Math.max(0, 1.55 - aspect);
  const aspectBackoff = narrowness * 2.2;
  const narrowPan = narrowness * 2.0;

  const startPosX = -2.65 - narrowness * 0.35 - narrowPan;
  const startPosY = 0.32;
  const startPosZ = 7.45 + aspectBackoff;

  const startTargetX = -2.28 - narrowPan;
  const startTargetY = 0.04;
  const startTargetZ = 0.0;

  const endPosX = 0.0;
  const endPosY = navOffsetWorldY;
  const endPosZ = zOneToOne;

  const endTargetX = 0.0;
  const endTargetY = navOffsetWorldY;
  const endTargetZ = 0.0;

  const arcLift = Math.sin(eased * Math.PI) * 0.32;

  outPos.set(
    THREE.MathUtils.lerp(startPosX, endPosX, eased),
    THREE.MathUtils.lerp(startPosY, endPosY, eased) + arcLift * 0.16,
    THREE.MathUtils.lerp(startPosZ, endPosZ, eased),
  );

  outTarget.set(
    THREE.MathUtils.lerp(startTargetX, endTargetX, eased),
    THREE.MathUtils.lerp(startTargetY, endTargetY, eased),
    THREE.MathUtils.lerp(startTargetZ, endTargetZ, eased),
  );

  return HERO_FOV;
}
