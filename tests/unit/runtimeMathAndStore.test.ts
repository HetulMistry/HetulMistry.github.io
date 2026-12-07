import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  HERO_FOV,
  computeOneToOneCameraZ,
  sampleZoomCameraState,
} from "../../src/components/3d/runtime/camera/CameraPath";
import { createRuntimeStore } from "../../src/components/3d/runtime/runtimeStore";

describe("CameraPath math white-box tests", () => {
  it("computes positive monotonic 1:1 camera Z distance and clamps minimum height", () => {
    const zMin = computeOneToOneCameraZ(100);
    const zClamped = computeOneToOneCameraZ(300);
    const z900 = computeOneToOneCameraZ(900);
    const z1200 = computeOneToOneCameraZ(1200);

    expect(zMin).toBeCloseTo(zClamped, 6);
    expect(z900).toBeGreaterThan(zClamped);
    expect(z1200).toBeGreaterThan(z900);
  });

  it("interpolates cleanly from Hero 3/4 view (p=0) to centered 1:1 dock (p=1)", () => {
    const posStart = new THREE.Vector3();
    const targetStart = new THREE.Vector3();
    const posEnd = new THREE.Vector3();
    const targetEnd = new THREE.Vector3();

    const fovStart = sampleZoomCameraState(-0.5, 1440, 900, posStart, targetStart);
    const fovEnd = sampleZoomCameraState(1.5, 1440, 900, posEnd, targetEnd);

    expect(fovStart).toBe(HERO_FOV);
    expect(fovEnd).toBe(HERO_FOV);

    expect(posStart.x).toBeCloseTo(-2.65, 5);
    expect(posStart.z).toBeCloseTo(7.45, 5);
    expect(targetStart.x).toBeCloseTo(-2.28, 5);

    expect(posEnd.x).toBeCloseTo(0, 6);
    expect(posEnd.y).toBeCloseTo(0, 6);
    expect(posEnd.z).toBeCloseTo(computeOneToOneCameraZ(900), 6);
    expect(targetEnd.length()).toBeCloseTo(0, 6);
  });

  it("applies aspect backoff on narrow desktop viewports", () => {
    const widePos = new THREE.Vector3();
    const narrowPos = new THREE.Vector3();
    const target = new THREE.Vector3();

    sampleZoomCameraState(0, 1600, 900, widePos, target);
    sampleZoomCameraState(0, 900, 900, narrowPos, target);

    expect(narrowPos.z).toBeGreaterThan(widePos.z);
    expect(narrowPos.x).toBeLessThan(widePos.x);
  });
});

describe("runtimeStore white-box tests", () => {
  it("tracks progress, pointer, slot, section anchors, hover, pulse, and invalidate callback", () => {
    const store = createRuntimeStore();
    const invalidate = vi.fn();

    store.setInvalidateCallback(invalidate);
    store.requestRender();
    expect(invalidate).toHaveBeenCalledTimes(1);

    store.setTargetProgress(0.75);
    store.setSmoothedProgress(0.5);
    expect(store.getTargetProgress()).toBe(0.75);
    expect(store.getSmoothedProgress()).toBe(0.5);

    store.setPointer(0.4, -0.2);
    expect(store.getPointer()).toEqual({ x: 0.4, y: -0.2 });

    expect(store.hasActiveSectionAnchor()).toBe(false);
    store.setSectionAnchor("about", { x: 1.2, y: -0.3, active: true });
    expect(store.hasActiveSectionAnchor()).toBe(true);
    expect(store.getSectionAnchor("about")).toEqual({
      x: 1.2,
      y: -0.3,
      active: true,
    });

    store.setSectionHovered("skills", true);
    expect(store.getSectionHovered("skills")).toBe(true);

    store.setCameraAnimating(true);
    store.setHoverAnimating(true);
    expect(store.isCameraAnimating()).toBe(true);
    expect(store.isHoverAnimating()).toBe(true);

    const beforeNow = performance.now() * 0.001;
    store.triggerSectionPulse("contact");
    expect(store.getSectionPulseTimestamp("contact")).toBeGreaterThanOrEqual(
      beforeNow - 0.05,
    );
    expect(store.hasActiveSectionPulse(beforeNow + 0.2)).toBe(true);
    expect(store.hasActiveSectionPulse(beforeNow + 5)).toBe(false);

    store.setInvalidateCallback(null);
    store.requestRender();
    expect(invalidate).toHaveBeenCalledTimes(1);
  });
});
