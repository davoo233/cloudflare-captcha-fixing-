import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface CloudflareTraceMap {
  [key: string]: string;
}

function parseCloudflareTrace(text: string): CloudflareTraceMap {
  const result: CloudflareTraceMap = {};
  for (const line of text.split('\n')) {
    const idx = line.indexOf('=');
    if (idx > 0) {
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      if (key) {
        result[key] = val;
      }
    }
  }
  return result;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<{ ok: boolean; status: number; latencyMs: number; body: string; error?: string }> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const body = await res.text();
    return {
      ok: res.ok,
      status: res.status,
      latencyMs: Date.now() - started,
      body,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      body: '',
      error: err instanceof Error ? err.message : 'Network request failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());

  app.get('/api/time-sync', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const now = Date.now();
    res.json({
      serverTimeMs: now,
      iso: new Date(now).toISOString(),
    });
  });

  app.get('/api/inspect-request', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const forwardedFor = req.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0].trim()
        : req.ip || '';

    res.json({
      observedIp: rawIp || 'unknown',
      userAgent: req.headers['user-agent'] || '',
      acceptLanguage: req.headers['accept-language'] || '',
      secChUa: req.headers['sec-ch-ua'] || '',
      secChUaPlatform: req.headers['sec-ch-ua-platform'] || '',
      secChUaMobile: req.headers['sec-ch-ua-mobile'] || '',
      cfRay: req.headers['cf-ray'] || '',
      cfIpCountry: req.headers['cf-ipcountry'] || '',
      protocol: req.protocol,
    });
  });

  app.get('/api/cloudflare-probe', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    const [traceRes, turnstileRes, dohRes] = await Promise.all([
      fetchWithTimeout('https://cloudflare.com/cdn-cgi/trace', {
        headers: { 'User-Agent': 'CloudflareDoctorProbe/1.0' },
      }),
      fetchWithTimeout('https://challenges.cloudflare.com/turnstile/v0/api.js', {
        method: 'HEAD',
        headers: { 'User-Agent': 'CloudflareDoctorProbe/1.0' },
      }),
      fetchWithTimeout('https://1.1.1.1/dns-query?name=challenges.cloudflare.com&type=A', {
        headers: { Accept: 'application/dns-json' },
      }),
    ]);

    const trace = traceRes.ok ? parseCloudflareTrace(traceRes.body) : null;
    let dohResolvedIps: string[] = [];
    if (dohRes.ok) {
      try {
        const parsed = JSON.parse(dohRes.body) as { Answer?: Array<{ type: number; data: string }> };
        dohResolvedIps = (parsed.Answer || [])
          .filter((a) => a.type === 1 && typeof a.data === 'string')
          .map((a) => a.data);
      } catch {
        dohResolvedIps = [];
      }
    }

    res.json({
      checkedAt: new Date().toISOString(),
      trace: {
        ok: traceRes.ok,
        status: traceRes.status,
        latencyMs: traceRes.latencyMs,
        error: traceRes.error || null,
        data: trace,
      },
      turnstileScript: {
        ok: turnstileRes.ok,
        status: turnstileRes.status,
        latencyMs: turnstileRes.latencyMs,
        error: turnstileRes.error || null,
      },
      dnsOverHttps: {
        ok: dohRes.ok,
        latencyMs: dohRes.latencyMs,
        resolvedIps: dohResolvedIps,
        error: dohRes.error || null,
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
