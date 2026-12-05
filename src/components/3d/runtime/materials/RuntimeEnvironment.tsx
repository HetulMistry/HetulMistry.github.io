import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Generates a lightweight procedural studio environment map in memory via PMREMGenerator
 * so brushed titanium, dark graphite, and glass surfaces catch crisp architectural
 * reflections without external HDRI network requests.
 */
export function RuntimeEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color("#07090d");

    const addStrip = (
      pos: [number, number, number],
      rot: [number, number, number],
      size: [number, number],
      color: string,
      intensity = 1,
    ) => {
      const geo = new THREE.PlaneGeometry(size[0], size[1]);
      const c = new THREE.Color(color).multiplyScalar(intensity);
      const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      envScene.add(mesh);
      return () => {
        geo.dispose();
        mat.dispose();
      };
    };

    const disposers = [
      addStrip([0, 8, 0], [Math.PI / 2, 0, 0], [18, 12], "#e2e8f0", 1.8),
      addStrip([-9, 2, 2], [0, Math.PI / 2, 0], [14, 6], "#38bdf8", 1.4),
      addStrip([9, 3, -4], [0, -Math.PI / 2, 0], [14, 6], "#a78bfa", 1.1),
      addStrip([0, -6, 0], [-Math.PI / 2, 0, 0], [16, 16], "#0f172a", 0.6),
    ];

    const renderTarget = pmrem.fromScene(envScene, 0.04);
    const prevEnv = scene.environment;
    Object.assign(scene, { environment: renderTarget.texture });

    return () => {
      Object.assign(scene, { environment: prevEnv });
      renderTarget.dispose();
      disposers.forEach((d) => d());
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
}
