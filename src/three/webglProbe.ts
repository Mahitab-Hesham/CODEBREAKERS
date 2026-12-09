interface WebGLCapabilitiesProbe {
  available: boolean;
  softwareGl: boolean;
}

let cachedProbe: WebGLCapabilitiesProbe | null = null;

function runProbeOnce(): WebGLCapabilitiesProbe {
  if (cachedProbe) return cachedProbe;
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    cachedProbe = { available: false, softwareGl: false };
    return cachedProbe;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedProbe = { available: false, softwareGl: true };
      return cachedProbe;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();

    cachedProbe = {
      available: true,
      softwareGl: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
    return cachedProbe;
  } catch {
    cachedProbe = { available: false, softwareGl: true };
    return cachedProbe;
  }
}

export function isWebGLAvailable(): boolean {
  return runProbeOnce().available;
}

export function isSoftwareWebGL(): boolean {
  return runProbeOnce().softwareGl;
}
