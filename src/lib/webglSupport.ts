/**
 * Whether this device can run the 3D runtime at a usable frame rate.
 *
 * Returns false when WebGL is missing or only available through a software
 * rasterizer (SwiftShader, llvmpipe, Microsoft Basic Render Driver...). Software
 * WebGL renders every frame on the CPU, which pins the main thread and makes the
 * page unresponsive, so those devices get the 2D layout instead. Computed once.
 */
let cached: boolean | null = null;

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export function hasHardwareWebGL(): boolean {
  if (cached !== null) return cached;
  if (typeof document === "undefined" || !window.WebGLRenderingContext) {
    return (cached = false);
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const attrs: WebGLContextAttributes = {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      preserveDrawingBuffer: false,
      // Browsers return null instead of a slow software context.
      failIfMajorPerformanceCaveat: true,
    };
    const gl = (canvas.getContext("webgl2", attrs) ||
      canvas.getContext("webgl", attrs)) as WebGLRenderingContext | null;
    if (!gl) return (cached = false);

    let renderer = "";
    const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugInfo) {
      renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? "");
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();

    cached = !SOFTWARE_RENDERER.test(renderer);
  } catch {
    cached = false;
  }
  return cached;
}
