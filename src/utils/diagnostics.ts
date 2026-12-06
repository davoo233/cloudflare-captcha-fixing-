export type DiagnosticStatus = 'pass' | 'warn' | 'fail';

export type DiagnosticCategory = 'clock' | 'browser' | 'network' | 'storage' | 'fingerprint';

export type SymptomType = 'stuck_verifying' | 'failed_loop' | 'network_error';

export type RepairModuleId =
  | 'ntp_clock_sync'
  | 'dns_hosts_clean'
  | 'winsock_proxy_reset'
  | 'ipv6_stabilize'
  | 'tls_cert_repair'
  | 'browser_cache_quic'
  | 'extension_audit';

export interface DiagnosticCheck {
  id: string;
  category: DiagnosticCategory;
  title: string;
  status: DiagnosticStatus;
  measuredValue: string;
  expectedValue: string;
  detail: string;
  recommendedModules: RepairModuleId[];
}

export interface BrowserEnvInput {
  webdriver: boolean;
  cookiesEnabled: boolean;
  localStorageAvailable: boolean;
  sessionStorageAvailable: boolean;
  indexedDbAvailable: boolean;
  webglAvailable: boolean;
  webglRenderer: string;
  canvasHashOk: boolean;
  userAgent: string;
  userAgentPlatformHint: string;
  platform: string;
  timezone: string;
  language: string;
  hardwareConcurrency: number;
  deviceMemory?: number;
  clientTurnstileScriptOk: boolean;
  clientTurnstileLatencyMs: number | null;
  clientTraceOk: boolean;
  clientTraceCountry?: string;
}

export interface ServerRequestInspect {
  observedIp: string;
  userAgent: string;
  acceptLanguage: string;
  secChUa: string;
  secChUaPlatform: string;
  cfRay: string;
  cfIpCountry: string;
}

export interface ServerProbeResult {
  trace: {
    ok: boolean;
    status: number;
    latencyMs: number;
    error: string | null;
    data: Record<string, string> | null;
  };
  turnstileScript: {
    ok: boolean;
    status: number;
    latencyMs: number;
    error: string | null;
  };
  dnsOverHttps: {
    ok: boolean;
    latencyMs: number;
    resolvedIps: string[];
    error: string | null;
  };
}

export interface DiagnosisSummary {
  overallState: 'healthy' | 'warning' | 'critical';
  passCount: number;
  warnCount: number;
  failCount: number;
  primarySuspectTitle: string;
  primarySuspectReason: string;
  recommendedModules: RepairModuleId[];
}

export function evaluateClockDrift(
  clientTimeMs: number,
  serverTimeMs: number,
  rttMs: number
): DiagnosticCheck {
  const oneWayLatency = Math.max(0, rttMs / 2);
  const adjustedClientMs = clientTimeMs + oneWayLatency;
  const driftMs = Math.round(adjustedClientMs - serverTimeMs);
  const absDriftSec = Math.abs(driftMs) / 1000;

  let status: DiagnosticStatus = 'pass';
  let detail =
    'Your system clock matches Universal Coordinated Time (UTC) and will not invalidate Cloudflare tokens.';
  let recommendedModules: RepairModuleId[] = [];

  if (absDriftSec > 45) {
    status = 'fail';
    detail =
      'System clock is off by more than 45 seconds. Cloudflare Turnstile tokens are timestamp-sensitive and immediately return Verification failed when the clock is skewed.';
    recommendedModules = ['ntp_clock_sync'];
  } else if (absDriftSec > 15) {
    status = 'warn';
    detail =
      'System clock drift is between 15 and 45 seconds. Running Windows NTP sync is recommended to prevent premature challenge expiration.';
    recommendedModules = ['ntp_clock_sync'];
  }

  const sign = driftMs >= 0 ? '+' : '-';
  return {
    id: 'clock-drift',
    category: 'clock',
    title: 'System UTC Clock & Timestamp Sync',
    status,
    measuredValue: `${sign}${absDriftSec.toFixed(2)}s`,
    expectedValue: '< 15.00s',
    detail,
    recommendedModules,
  };
}

export function evaluateBrowserChecks(
  env: BrowserEnvInput,
  serverInspect?: ServerRequestInspect
): DiagnosticCheck[] {
  const checks: DiagnosticCheck[] = [];

  // 1. Direct client Turnstile script reachability
  if (!env.clientTurnstileScriptOk) {
    checks.push({
      id: 'client-turnstile-script',
      category: 'network',
      title: 'Direct Browser Access to Turnstile Script',
      status: 'fail',
      measuredValue: 'Blocked / Failed',
      expectedValue: 'HTTP 200 (challenges.cloudflare.com)',
      detail:
        'The browser could not load challenges.cloudflare.com/turnstile/v0/api.js. Common causes include hosts file overrides, aggressive ad/script blockers (uBlock/AdGuard), antivirus HTTPS scanning, or broken DNS/proxy settings.',
      recommendedModules: ['dns_hosts_clean', 'winsock_proxy_reset', 'tls_cert_repair', 'extension_audit'],
    });
  } else {
    const slow = (env.clientTurnstileLatencyMs ?? 0) > 2500;
    checks.push({
      id: 'client-turnstile-script',
      category: 'network',
      title: 'Direct Browser Access to Turnstile Script',
      status: slow ? 'warn' : 'pass',
      measuredValue: `${env.clientTurnstileLatencyMs ?? 0} ms`,
      expectedValue: '< 2500 ms',
      detail: slow
        ? 'The Cloudflare script loaded with high latency, which can stall challenges on Verifying... Disabling unstable QUIC/HTTP3 and setting clean DNS is recommended.'
        : 'The challenges.cloudflare.com script loaded cleanly without blocking.',
      recommendedModules: slow ? ['dns_hosts_clean', 'browser_cache_quic'] : [],
    });
  }

  // 2. Automation / WebDriver check
  checks.push({
    id: 'webdriver-flag',
    category: 'fingerprint',
    title: 'Browser Automation Flag (WebDriver)',
    status: env.webdriver ? 'fail' : 'pass',
    measuredValue: env.webdriver ? 'navigator.webdriver = true' : 'Normal Browser (false)',
    expectedValue: 'false',
    detail: env.webdriver
      ? 'Browser reported active automation control (WebDriver). Cloudflare automatically flags WebDriver sessions and rejects Turnstile challenges.'
      : 'No automation or bot control flags detected in navigator.',
    recommendedModules: env.webdriver ? ['browser_cache_quic'] : [],
  });

  // 3. Storage & Cookies check
  const storageOk =
    env.cookiesEnabled &&
    env.localStorageAvailable &&
    env.sessionStorageAvailable &&
    env.indexedDbAvailable;
  checks.push({
    id: 'storage-cookies',
    category: 'storage',
    title: 'Browser Cookies & Local Storage',
    status: storageOk ? 'pass' : 'fail',
    measuredValue: storageOk ? 'Cookies + Storage Active' : 'Restricted / Blocked',
    expectedValue: 'Enabled',
    detail: storageOk
      ? 'Cookies, LocalStorage, and IndexedDB are enabled so Cloudflare can store cf_clearance tokens.'
      : 'Blocked cookies or storage (e.g., Strict privacy mode or tracker-blocking extensions) prevent Cloudflare from saving clearance tokens and cause verification loops.',
    recommendedModules: storageOk ? [] : ['browser_cache_quic', 'extension_audit'],
  });

  // 4. WebGL & Canvas Fingerprinting
  const renderer = env.webglRenderer.trim() || 'Unavailable';
  const suspiciousRenderer = /swiftshader|llvmpipe|blocked|spoof/i.test(renderer);
  let fpStatus: DiagnosticStatus = 'pass';
  let fpDetail = 'Canvas and WebGL graphics APIs are available without tampering.';
  let fpModules: RepairModuleId[] = [];

  if (!env.webglAvailable || !env.canvasHashOk) {
    fpStatus = 'fail';
    fpDetail =
      'Canvas or WebGL rendering is blocked or corrupted. Anti-fingerprinting extensions (CanvasBlocker, Aggressive Shields) frequently cause Cloudflare Turnstile Verification failed errors.';
    fpModules = ['extension_audit', 'browser_cache_quic'];
  } else if (suspiciousRenderer) {
    fpStatus = 'warn';
    fpDetail =
      'Software or modified WebGL renderer detected. On Windows, keeping Browser Hardware Acceleration enabled helps pass Turnstile hardware telemetry checks.';
    fpModules = ['browser_cache_quic', 'extension_audit'];
  }

  checks.push({
    id: 'canvas-webgl',
    category: 'fingerprint',
    title: 'WebGL & Canvas Graphics Integrity',
    status: fpStatus,
    measuredValue: renderer.length > 36 ? `${renderer.slice(0, 35)}...` : renderer,
    expectedValue: 'Hardware GPU + Canvas OK',
    detail: fpDetail,
    recommendedModules: fpModules,
  });

  // 5. User-Agent vs Server / Platform consistency
  const cleanHintPlatform = env.userAgentPlatformHint.replace(/"/g, '').trim();
  const uaMatchesServer =
    !serverInspect || !serverInspect.userAgent || serverInspect.userAgent === env.userAgent;
  const windowsUaMismatch =
    /Windows/i.test(env.userAgent) &&
    cleanHintPlatform.length > 0 &&
    !/Windows/i.test(cleanHintPlatform);

  const uaConsistent = uaMatchesServer && !windowsUaMismatch;
  checks.push({
    id: 'ua-consistency',
    category: 'fingerprint',
    title: 'User-Agent & Client Hints Consistency',
    status: uaConsistent ? 'pass' : 'fail',
    measuredValue: uaConsistent
      ? cleanHintPlatform || 'Consistent'
      : `Mismatch (${cleanHintPlatform || 'Header Altered'})`,
    expectedValue: 'Matching UA & Sec-CH-UA',
    detail: uaConsistent
      ? 'Browser navigator identity matches HTTP request headers sent to the server.'
      : 'Mismatch detected between JavaScript User-Agent and network headers (typically caused by UA-spoofing extensions or header-modifying proxies).',
    recommendedModules: uaConsistent ? [] : ['extension_audit', 'winsock_proxy_reset'],
  });

  // 6. Timezone vs Cloudflare Trace Country plausibility
  let tzStatus: DiagnosticStatus = 'pass';
  let tzDetail = `Browser timezone (${env.timezone}) inspected.`;
  let tzModules: RepairModuleId[] = [];
  const country = env.clientTraceCountry || serverInspect?.cfIpCountry || '';

  if (country && country !== 'XX') {
    const isIranTz = env.timezone === 'Asia/Tehran';
    if (isIranTz && country !== 'IR') {
      tzStatus = 'warn';
      tzDetail = `Your exit IP resolves to ${country} while Windows timezone is set to Asia/Tehran. Geo-timezone mismatches can trigger stricter Turnstile risk scoring on VPNs.`;
      tzModules = ['ipv6_stabilize', 'ntp_clock_sync'];
    } else if (!isIranTz && country === 'IR') {
      tzStatus = 'warn';
      tzDetail = `Your exit IP region (${country}) does not match system timezone ${env.timezone}; aligning Windows timezone to your connection is recommended.`;
      tzModules = ['ntp_clock_sync'];
    }
  }

  checks.push({
    id: 'timezone-geo',
    category: 'network',
    title: 'System Timezone vs IP Region Alignment',
    status: tzStatus,
    measuredValue: country ? `${env.timezone} · IP: ${country}` : env.timezone,
    expectedValue: 'Aligned Timezone & IP Region',
    detail: tzDetail,
    recommendedModules: tzModules,
  });

  return checks;
}

export function evaluateServerProbe(probe: ServerProbeResult): DiagnosticCheck[] {
  const checks: DiagnosticCheck[] = [];

  const traceOk = probe.trace.ok && probe.trace.data;
  const warpState = probe.trace.data?.warp || 'unknown';
  const tlsVer = probe.trace.data?.tls || 'unknown';

  checks.push({
    id: 'server-cf-trace',
    category: 'network',
    title: 'Cloudflare Edge Trace Reachability',
    status: traceOk ? 'pass' : 'fail',
    measuredValue: traceOk
      ? `${probe.trace.latencyMs} ms · ${tlsVer} · colo=${probe.trace.data?.colo || '-'}`
      : `Error (${probe.trace.status})`,
    expectedValue: 'HTTP 200 + TLSv1.3',
    detail: traceOk
      ? `Edge connection succeeded (WARP: ${warpState}). If Turnstile fails locally on Windows, inspect TLS interception, DNS hijacking, or browser profile state.`
      : 'Could not reach cloudflare.com/cdn-cgi/trace. Verify DNS resolution, proxy rules, or VPN tunnel routing.',
    recommendedModules: traceOk ? [] : ['dns_hosts_clean', 'winsock_proxy_reset'],
  });

  const dohIps = probe.dnsOverHttps.resolvedIps;
  checks.push({
    id: 'doh-resolution',
    category: 'network',
    title: 'Secure DNS (1.1.1.1 DoH) Resolution',
    status: probe.dnsOverHttps.ok && dohIps.length > 0 ? 'pass' : 'warn',
    measuredValue:
      dohIps.length > 0 ? dohIps.slice(0, 2).join(', ') : `Error (${probe.dnsOverHttps.latencyMs} ms)`,
    expectedValue: 'Valid Cloudflare Edge IP',
    detail:
      dohIps.length > 0
        ? 'challenges.cloudflare.com resolved properly via Cloudflare 1.1.1.1 DoH. Local Windows ISP DNS or Hosts overrides may still return invalid IPs unless repaired.'
        : 'DoH verification encountered an error; configuring clean 1.1.1.1 or 8.8.8.8 DNS on Windows adapters is recommended.',
    recommendedModules: ['dns_hosts_clean'],
  });

  return checks;
}

export function synthesizeDiagnosis(
  checks: DiagnosticCheck[],
  symptom: SymptomType
): DiagnosisSummary {
  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;

  const moduleSet = new Set<RepairModuleId>();
  for (const check of checks) {
    if (check.status !== 'pass') {
      for (const mod of check.recommendedModules) {
        moduleSet.add(mod);
      }
    }
  }

  if (symptom === 'stuck_verifying') {
    moduleSet.add('browser_cache_quic');
    moduleSet.add('ipv6_stabilize');
    moduleSet.add('ntp_clock_sync');
  } else if (symptom === 'failed_loop') {
    moduleSet.add('ntp_clock_sync');
    moduleSet.add('extension_audit');
    moduleSet.add('browser_cache_quic');
  } else if (symptom === 'network_error') {
    moduleSet.add('dns_hosts_clean');
    moduleSet.add('winsock_proxy_reset');
    moduleSet.add('tls_cert_repair');
  }

  const firstFail = checks.find((c) => c.status === 'fail');
  const firstWarn = checks.find((c) => c.status === 'warn');

  let overallState: DiagnosisSummary['overallState'] = 'healthy';
  let primarySuspectTitle =
    'Current browser tab looks healthy — issue likely lives in Windows network stack, TLS inspection, or main profile';
  let primarySuspectReason =
    'No critical failure was observed inside this browser sandbox, so Turnstile failures on other sites are usually caused by Windows-level HTTPS/TLS MITM inspection, VPN IP rotation/IPv6 leaks, corrupted Service Workers, or conflicting extensions — all inspected by the Windows Doctor utility.';

  if (firstFail) {
    overallState = 'critical';
    primarySuspectTitle = firstFail.title;
    primarySuspectReason = firstFail.detail;
  } else if (firstWarn) {
    overallState = 'warning';
    primarySuspectTitle = firstWarn.title;
    primarySuspectReason = firstWarn.detail;
  }

  return {
    overallState,
    passCount,
    warnCount,
    failCount,
    primarySuspectTitle,
    primarySuspectReason,
    recommendedModules: Array.from(moduleSet),
  };
}
