import type { Theme } from "@/lib/theme";

/**
 * Lightweight studio directional/hemisphere fill rig matching the portfolio's
 * cool slate, cyan, and violet accent highlights without runtime PMREMGenerator
 * cubemap convolution stalls during initial page load.
 */
export function RuntimeEnvironment({ theme = "dark" }: { theme?: Theme }) {
  const isLight = theme === "light";

  return (
    <>
      <directionalLight
        position={[0, 8, -3]}
        intensity={isLight ? 0.85 : 1.15}
        color={isLight ? "#ffffff" : "#e2e8f0"}
      />
      <directionalLight
        position={[-6, 3, 8]}
        intensity={isLight ? 0.95 : 1.35}
        color={isLight ? "#bae6fd" : "#7dd3fc"}
      />
      <directionalLight
        position={[6, -2, 7]}
        intensity={isLight ? 0.7 : 0.95}
        color={isLight ? "#ddd6fe" : "#c4b5fd"}
      />
    </>
  );
}
