import type { RepairModuleId } from '../utils/diagnostics';

export type CauseDomain = 'all' | 'network' | 'browser' | 'windows' | 'security';

export interface CauseEntry {
  id: string;
  domain: Exclude<CauseDomain, 'all'>;
  title: string;
  symptomMatch: string;
  whyItHappens: string;
  autoFixModule: RepairModuleId;
  manualCommand: string;
}

export const CLOUDFLARE_CAUSES: CauseEntry[] = [
  {
    id: 'clock-skew',
    domain: 'windows',
    title: 'ناهماهنگی ساعت یا تاریخ ویندوز (Clock Drift)',
    symptomMatch: 'کپچا سریع Fail می‌شود یا مدام ریست می‌شود',
    whyItHappens:
      'توکن امنیتی Cloudflare Turnstile دارای زمان انقضای بسیار کوتاه است. اگر ساعت ویندوز بیش از ۳۰ ثانیه با UTC اختلاف داشته باشد، سرور کلادفلار چالش را نامعتبر تشخیص می‌دهد.',
    autoFixModule: 'ntp_clock_sync',
    manualCommand: 'w32tm /resync /force',
  },
  {
    id: 'quic-http3',
    domain: 'browser',
    title: 'اختلال پروتکل QUIC / HTTP3 در مرورگرهای کرومیوم',
    symptomMatch: 'گیر کردن دائمی روی حالت Verifying... Stuck',
    whyItHappens:
      'در بسیاری از اینترنت‌ها و VPNها، بسته‌های UDP پورت 443 توسط فایروال یا ISP مختل می‌شوند و اسکریپت چالش Turnstile روی بارگذاری معلق می‌ماند.',
    autoFixModule: 'browser_cache_quic',
    manualCommand: 'chrome://flags/#enable-quic -> Disabled',
  },
  {
    id: 'ipv6-dual-stack',
    domain: 'network',
    title: 'نشت یا ناهماهنگی IPv6 و IPv4 هنگام استفاده از VPN',
    symptomMatch: 'حالت چرخش بی‌نهایت یا خطای تغییر IP حین تأیید',
    whyItHappens:
      'صفحه اصلی سایت با آی‌پی IPv4 فیلترشکن باز می‌شود اما درخواست challenges.cloudflare.com از IPv6 واقعی سیستم ارسال می‌شود و کلادفلار به دلیل تغییر IP، چالش را رد می‌کند.',
    autoFixModule: 'ipv6_stabilize',
    manualCommand: 'netsh interface teredo set state disabled',
  },
  {
    id: 'fingerprint-extensions',
    domain: 'browser',
    title: 'افزونه‌های ضد-اثرانگشت و مسدودساز اسکریپت',
    symptomMatch: 'چالش Turnstile پس از چند ثانیه Failed می‌شود',
    whyItHappens:
      'افزونه‌هایی مثل CanvasBlocker، Privacy Badger، Ghostery، NoScript یا سپر تهاجمی Brave مقدارهای Canvas/WebGL را دستکاری کرده و کلادفلار مرورگر را به عنوان ربات علامت می‌زند.',
    autoFixModule: 'extension_audit',
    manualCommand: 'chrome.exe --user-data-dir="%TEMP%\\CleanProfile" --disable-quic',
  },
  {
    id: 'stale-proxy-winsock',
    domain: 'network',
    title: 'باقی‌مانده پراکسی‌های خراب VPN در رجیستری و Winsock',
    symptomMatch: 'خطای اتصال به challenges.cloudflare.com یا تایم‌اوت',
    whyItHappens:
      'برخی کلاینت‌های VPN مثل v2ray، Nekoray یا Clash پس از بسته شدن ناگهانی، آدرس Proxy یا PAC خراب را در Internet Settings و WinHTTP باقی می‌گذارند.',
    autoFixModule: 'winsock_proxy_reset',
    manualCommand: 'netsh winhttp reset proxy && netsh winsock reset',
  },
  {
    id: 'hosts-dns-poisoning',
    domain: 'network',
    title: 'مسدودسازی یا تغییر مسیر DNS و فایل Hosts',
    symptomMatch: 'ویجت کلادفلار اصلاً لود نمی‌شود یا Troubleshoot نمایش داده می‌شود',
    whyItHappens:
      'DNS پیش‌فرض شرکت اینترنتی یا رکوردهای قدیمی در فایل Hosts ویندوز، دامنه challenges.cloudflare.com را به آی‌پی اشتباه هدایت می‌کند.',
    autoFixModule: 'dns_hosts_clean',
    manualCommand: 'ipconfig /flushdns',
  },
  {
    id: 'antivirus-mitm',
    domain: 'security',
    title: 'رهگیری ترافیک HTTPS توسط آنتی‌ویروس (SSL Scanning)',
    symptomMatch: 'خطای TLS / گواهی یا رد شدن خودکار کپچا در همه مرورگرها',
    whyItHappens:
      'آنتی‌ویروس‌هایی مانند Kaspersky، ESET، Avast و Bitdefender با تزریق گواهی ریشه خودشان TLS Fingerprint مرورگر را تغییر می‌دهند که با الگوریتم JA3/JA4 کلادفلار تداخل دارد.',
    autoFixModule: 'tls_cert_repair',
    manualCommand: 'certutil -generateSSTFromWU roots.sst',
  },
  {
    id: 'corrupt-service-worker',
    domain: 'browser',
    title: 'خراب شدن کش Service Worker و کوکی cf_clearance',
    symptomMatch: 'گیر کردن کپچا فقط در یک مرورگر خاص',
    whyItHappens:
      'ذخیره ناقص کش یا Service Worker مربوط به challenges.cloudflare.com باعث می‌شود اسکریپت قدیمی یا معیوب اجرا شود و توکن جدید ثبت نگردد.',
    autoFixModule: 'browser_cache_quic',
    manualCommand: 'Delete %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Service Worker',
  },
];
