import type {
  BrowserEnvInput,
  DiagnosticCheck,
  ServerProbeResult,
  ServerRequestInspect,
} from './diagnostics';
import {
  evaluateBrowserChecks,
  evaluateClockDrift,
  evaluateServerProbe,
} from './diagnostics';

function checkStorage(type: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const store = window[type];
    const key = '__cf_doc_test__';
    store.setItem(key, '1');
    const val = store.getItem(key);
    store.removeItem(key);
    return val === '1';
  } catch {
    return false;
  }
}

function checkIndexedDb(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (!('indexedDB' in window)) {
        resolve(false);
        return;
      }
      const req = window.indexedDB.open('__cf_doc_idb_test__', 1);
      req.onsuccess = () => {
        try {
          req.result.close();
          window.indexedDB.deleteDatabase('__cf_doc_idb_test__');
        } catch {
          // ignore cleanup failure
        }
        resolve(true);
      };
      req.onerror = () => resolve(false);
      req.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function checkWebGL(): { available: boolean; renderer: string } {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGLRenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { available: false, renderer: 'WebGL Disabled' };
    }
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      const renderer = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
      return { available: true, renderer: renderer || 'WebGL Active' };
    }
    return { available: true, renderer: String(gl.getParameter(gl.RENDERER) || 'WebGL Active') };
  } catch {
    return { available: false, renderer: 'WebGL Error' };
  }
}

function checkCanvasIntegrity(): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#f38020';
    ctx.fillRect(0, 0, 60, 32);
    ctx.fillStyle = '#0b0f17';
    ctx.font = '14px sans-serif';
    ctx.fillText('CF-Probe', 8, 20);
    const dataUrl = canvas.toDataURL();
    return dataUrl.startsWith('data:image/png;base64,') && dataUrl.length > 100;
  } catch {
    return false;
  }
}

async function probeClientTurnstileScript(): Promise<{ ok: boolean; latencyMs: number | null }> {
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    await fetch('https://challenges.cloudflare.com/turnstile/v0/api.js', {
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal,
    });
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  } catch {
    return { ok: false, latencyMs: null };
  } finally {
    clearTimeout(timer);
  }
}

async function probeClientTrace(): Promise<{ ok: boolean; country?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://cloudflare.com/cdn-cgi/trace', {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false };
    const text = await res.text();
    const match = text.match(/^loc=([A-Z]{2})/m);
    return { ok: true, country: match?.[1] };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export interface LiveScanBundle {
  checks: DiagnosticCheck[];
  serverInspect: ServerRequestInspect | null;
  serverProbe: ServerProbeResult | null;
  browserEnv: BrowserEnvInput;
  scannedAt: string;
}

export async function runFullLiveDiagnostic(
  onProgress?: (stepLabel: string) => void
): Promise<LiveScanBundle> {
  onProgress?.('Measuring system UTC clock drift against server...');
  const t0 = performance.now();
  const clientStartMs = Date.now();
  let clockCheck: DiagnosticCheck;

  try {
    const timeRes = await fetch('/api/time-sync', { cache: 'no-store' });
    const rttMs = Math.round(performance.now() - t0);
    const timeJson = (await timeRes.json()) as { serverTimeMs: number };
    clockCheck = evaluateClockDrift(clientStartMs, timeJson.serverTimeMs, rttMs);
  } catch {
    clockCheck = {
      id: 'clock-drift',
      category: 'clock',
      title: 'System UTC Clock & Timestamp Sync',
      status: 'warn',
      measuredValue: 'Unreachable',
      expectedValue: '< 15.00s',
      detail: 'Could not reach the server time-sync endpoint.',
      recommendedModules: ['ntp_clock_sync'],
    };
  }

  onProgress?.('Checking headers, WebGL, cookies, and Turnstile reachability...');
  const [inspectRes, probeRes, indexedDbAvailable, scriptProbe, traceProbe] = await Promise.all([
    fetch('/api/inspect-request', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<ServerRequestInspect>) : null))
      .catch(() => null),
    fetch('/api/cloudflare-probe', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<ServerProbeResult>) : null))
      .catch(() => null),
    checkIndexedDb(),
    probeClientTurnstileScript(),
    probeClientTrace(),
  ]);

  const webgl = checkWebGL();
  const navWithUaData = navigator as Navigator & {
    userAgentData?: { platform?: string };
    deviceMemory?: number;
  };

  const browserEnv: BrowserEnvInput = {
    webdriver: Boolean(navigator.webdriver),
    cookiesEnabled: navigator.cookieEnabled,
    localStorageAvailable: checkStorage('localStorage'),
    sessionStorageAvailable: checkStorage('sessionStorage'),
    indexedDbAvailable,
    webglAvailable: webgl.available,
    webglRenderer: webgl.renderer,
    canvasHashOk: checkCanvasIntegrity(),
    userAgent: navigator.userAgent,
    userAgentPlatformHint: navWithUaData.userAgentData?.platform || '',
    platform: navigator.platform || '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown',
    language: navigator.language || 'Unknown',
    hardwareConcurrency: navigator.hardwareConcurrency || 0,
    deviceMemory: navWithUaData.deviceMemory,
    clientTurnstileScriptOk: scriptProbe.ok,
    clientTurnstileLatencyMs: scriptProbe.latencyMs,
    clientTraceOk: traceProbe.ok,
    clientTraceCountry: traceProbe.country,
  };

  onProgress?.('Aggregating root-cause findings...');
  const browserChecks = evaluateBrowserChecks(browserEnv, inspectRes || undefined);
  const serverChecks = probeRes ? evaluateServerProbe(probeRes) : [];

  return {
    checks: [clockCheck, ...browserChecks, ...serverChecks],
    serverInspect: inspectRes,
    serverProbe: probeRes,
    browserEnv,
    scannedAt: new Date().toLocaleTimeString('en-US', { hour12: false }),
  };
}
