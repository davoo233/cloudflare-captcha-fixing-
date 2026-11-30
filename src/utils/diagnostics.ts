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
  let detail = 'ساعت سیستم شما با ساعت جهانی (UTC) هماهنگ است و باعث رد شدن توکن کلادفلار نمی‌شود.';
  let recommendedModules: RepairModuleId[] = [];

  if (absDriftSec > 45) {
    status = 'fail';
    detail =
      'اختلاف ساعت ویندوز بیش از ۴۵ ثانیه است. توکن‌های Turnstile کلادفلار به مهر زمانی (Timestamp) حساس هستند و با ساعت ناهماهنگ فوراً Fail می‌شوند.';
    recommendedModules = ['ntp_clock_sync'];
  } else if (absDriftSec > 15) {
    status = 'warn';
    detail =
      'اختلاف ساعت سیستم بین ۱۵ تا ۴۵ ثانیه است. همگام‌سازی NTP ویندوز برای جلوگیری از انقضای زودهنگام کپچا توصیه می‌شود.';
    recommendedModules = ['ntp_clock_sync'];
  }

  const sign = driftMs >= 0 ? '+' : '-';
  return {
    id: 'clock-drift',
    category: 'clock',
    title: 'همگام‌سازی ساعت و تایم‌استمپ سیستم',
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
      title: 'دسترسی مستقیم مرورگر به اسکریپت Turnstile',
      status: 'fail',
      measuredValue: 'Blocked / Failed',
      expectedValue: 'HTTP 200 (challenges.cloudflare.com)',
      detail:
        'مرورگر نتوانست challenges.cloudflare.com/turnstile/v0/api.js را بارگذاری کند. علت معمولاً فایل Hosts، مسدودساز تبلیغات/اسکریپت (uBlock/AdGuard)، آنتی‌ویروس HTTPS یا اختلال DNS/Proxy است.',
      recommendedModules: ['dns_hosts_clean', 'winsock_proxy_reset', 'tls_cert_repair', 'extension_audit'],
    });
  } else {
    const slow = (env.clientTurnstileLatencyMs ?? 0) > 2500;
    checks.push({
      id: 'client-turnstile-script',
      category: 'network',
      title: 'دسترسی مستقیم مرورگر به اسکریپت Turnstile',
      status: slow ? 'warn' : 'pass',
      measuredValue: `${env.clientTurnstileLatencyMs ?? 0} ms`,
      expectedValue: '< 2500 ms',
      detail: slow
        ? 'اسکریپت کلادفلار با تأخیر بالا بارگذاری شد؛ ممکن است روی Verifying... معطل بماند. بررسی QUIC/HTTP3 و DNS پیشنهاد می‌شود.'
        : 'اسکریپت اصلی challenges.cloudflare.com بدون مسدودیت در مرورگر بارگذاری شد.',
      recommendedModules: slow ? ['dns_hosts_clean', 'browser_cache_quic'] : [],
    });
  }

  // 2. Automation / WebDriver check
  checks.push({
    id: 'webdriver-flag',
    category: 'fingerprint',
    title: 'پرچم اتوماسیون مرورگر (WebDriver)',
    status: env.webdriver ? 'fail' : 'pass',
    measuredValue: env.webdriver ? 'navigator.webdriver = true' : 'Normal Browser (false)',
    expectedValue: 'false',
    detail: env.webdriver
      ? 'مرورگر در حالت کنترل خودکار (WebDriver) شناسایی شد. کلادفلار این نشست را ربات تشخیص داده و کپچا را Fail می‌کند.'
      : 'نشانه اتوماسیون یا ربات‌بودن در شیء navigator مرورگر دیده نشد.',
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
    title: 'کوکی‌ها و حافظه محلی مرورگر (Storage)',
    status: storageOk ? 'pass' : 'fail',
    measuredValue: storageOk ? 'Cookies + Storage Active' : 'Restricted / Blocked',
    expectedValue: 'Enabled',
    detail: storageOk
      ? 'کوکی، LocalStorage و IndexedDB فعال هستند و کلادفلار می‌تواند توکن cf_clearance را ذخیره کند.'
      : 'مسدود بودن کوکی یا Storage (مثلاً حالت Strict / Incognito یا افزونه حریم خصوصی) باعث حلقه بی‌پایان Verifying... می‌شود.',
    recommendedModules: storageOk ? [] : ['browser_cache_quic', 'extension_audit'],
  });

  // 4. WebGL & Canvas Fingerprinting
  const renderer = env.webglRenderer.trim() || 'Unavailable';
  const suspiciousRenderer = /swiftshader|llvmpipe|blocked|spoof/i.test(renderer);
  let fpStatus: DiagnosticStatus = 'pass';
  let fpDetail = 'Canvas و WebGL بدون دستکاری یا مسدودسازی در دسترس هستند.';
  let fpModules: RepairModuleId[] = [];

  if (!env.webglAvailable || !env.canvasHashOk) {
    fpStatus = 'fail';
    fpDetail =
      'بخش Canvas یا WebGL مرورگر مسدود یا خراب است. افزونه‌های ضد-اثرانگشت (CanvasBlocker، Brave Shields Aggressive) باعث Fail شدن چالش کلادفلار می‌شوند.';
    fpModules = ['extension_audit', 'browser_cache_quic'];
  } else if (suspiciousRenderer) {
    fpStatus = 'warn';
    fpDetail =
      'رندرر نرم‌افزاری یا تغییریافته WebGL شناسایی شد. در ویندوز بهتر است شتاب‌سخت‌افزاری (Hardware Acceleration) مرورگر روشن باشد.';
    fpModules = ['browser_cache_quic', 'extension_audit'];
  }

  checks.push({
    id: 'canvas-webgl',
    category: 'fingerprint',
    title: 'سلامت گرافیک WebGL و Canvas مرورگر',
    status: fpStatus,
    measuredValue: renderer.length > 36 ? `${renderer.slice(0, 35)}…` : renderer,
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
    title: 'تطابق User-Agent و هدرهای Client Hints',
    status: uaConsistent ? 'pass' : 'fail',
    measuredValue: uaConsistent
      ? cleanHintPlatform || 'Consistent'
      : `Mismatch (${cleanHintPlatform || 'Header Altered'})`,
    expectedValue: 'Matching UA & Sec-CH-UA',
    detail: uaConsistent
      ? 'مشخصات مرورگر در جاوااسکریپت با هدرهای ارسالی به سرور یکسان است.'
      : 'تفاوت بین User-Agent مرورگر و هدرهای شبکه دیده شد (معمولاً ناشی از افزونه تغییر UA یا پراکسی دستکاری‌کننده هدر).',
    recommendedModules: uaConsistent ? [] : ['extension_audit', 'winsock_proxy_reset'],
  });

  // 6. Timezone vs Cloudflare Trace Country plausibility
  let tzStatus: DiagnosticStatus = 'pass';
  let tzDetail = `منطقه زمانی مرورگر (${env.timezone}) بررسی شد.`;
  let tzModules: RepairModuleId[] = [];
  const country = env.clientTraceCountry || serverInspect?.cfIpCountry || '';

  if (country && country !== 'XX') {
    const isIranTz = env.timezone === 'Asia/Tehran';
    if (isIranTz && country !== 'IR') {
      tzStatus = 'warn';
      tzDetail = `آی‌پی شما از کشور ${country} دیده می‌شود اما ساعت ویندوز روی Asia/Tehran است. این ناهماهنگی در برخی VPNها حساسیت کلادفلار را بالا می‌برد.`;
      tzModules = ['ipv6_stabilize', 'ntp_clock_sync'];
    } else if (!isIranTz && country === 'IR') {
      tzStatus = 'warn';
      tzDetail = `آی‌پی ایران (${country}) با منطقه زمانی ${env.timezone} هم‌خوانی ندارد؛ بهتر است منطقه زمانی ویندوز با شبکه هماهنگ باشد.`;
      tzModules = ['ntp_clock_sync'];
    }
  }

  checks.push({
    id: 'timezone-geo',
    category: 'network',
    title: 'تطابق منطقه زمانی سیستم با کشور آی‌پی',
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
    title: 'پاسخ سرویس مرکزی Cloudflare Trace',
    status: traceOk ? 'pass' : 'fail',
    measuredValue: traceOk
      ? `${probe.trace.latencyMs} ms · ${tlsVer} · colo=${probe.trace.data?.colo || '-'}`
      : `Error (${probe.trace.status})`,
    expectedValue: 'HTTP 200 + TLSv1.3',
    detail: traceOk
      ? `اتصال به لبه کلادفلار برقرار است (وضعیت WARP: ${warpState}). اگر مرورگر شما خطا می‌دهد، مشکل در تنظیمات محلی ویندوز یا مرورگر است.`
      : 'ارتباط با cdn-cgi/trace کلادفلار برقرار نشد. بررسی DNS، فیلترشکن و مسیر شبکه ضروری است.',
    recommendedModules: traceOk ? [] : ['dns_hosts_clean', 'winsock_proxy_reset'],
  });

  const dohIps = probe.dnsOverHttps.resolvedIps;
  checks.push({
    id: 'doh-resolution',
    category: 'network',
    title: 'تفکیک DNS امن (1.1.1.1) برای دامنه کپچا',
    status: probe.dnsOverHttps.ok && dohIps.length > 0 ? 'pass' : 'warn',
    measuredValue:
      dohIps.length > 0 ? dohIps.slice(0, 2).join(', ') : `Error (${probe.dnsOverHttps.latencyMs} ms)`,
    expectedValue: 'Valid Cloudflare Edge IP',
    detail:
      dohIps.length > 0
        ? 'دامنه challenges.cloudflare.com از طریق 1.1.1.1 به درستی ترجمه می‌شود. در ویندوز ممکن است DNS پیش‌فرض ISP یا فایل Hosts آدرس اشتباه برگرداند.'
        : 'بررسی DoH با اختلال مواجه شد؛ تنظیم DNS به 1.1.1.1 یا 8.8.8.8 در ویندوز توصیه می‌شود.',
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

  // Always include baseline repair modules matched to user's reported Turnstile symptom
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
  let primarySuspectTitle = 'محیط فعلی این برگه سالم است — احتمال تداخل در سطح ویندوز یا پروفایل اصلی مرورگر';
  let primarySuspectReason =
    'در تست زنده این صفحه خطای بحرانی دیده نشد؛ اما اگر در سایت‌های دیگر روی Verifying... گیر می‌کنید، معمولاً علت آن کش/Service Worker خراب کلادفلار، پروتکل QUIC، نشت IPv6 در VPN یا رهگیری HTTPS آنتی‌ویروس ویندوز است که اپلیکیشن ویندوز هر دو را خودکار رفع می‌کند.';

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
