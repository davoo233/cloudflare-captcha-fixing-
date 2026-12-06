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
    title: 'Windows UTC Clock Drift or Geo-Timezone Mismatch',
    symptomMatch: 'Captcha returns Verification failed quickly or loops endlessly',
    whyItHappens:
      'Cloudflare Turnstile tokens have a strict short expiration window. A Windows clock skewed by more than 15-45 seconds—or a timezone contradicting your VPN country—causes immediate token rejection.',
    autoFixModule: 'ntp_clock_sync',
    manualCommand: 'w32tm /resync /force',
  },
  {
    id: 'quic-http3',
    domain: 'browser',
    title: 'Unstable QUIC / HTTP3 Protocol in Chromium Browsers',
    symptomMatch: 'Widget spins indefinitely on Verifying... Stuck',
    whyItHappens:
      'Many ISPs and VPN tunnels drop or throttle UDP port 443 traffic. When browsers attempt HTTP/3 (QUIC) to challenges.cloudflare.com, challenge verification stalls silently.',
    autoFixModule: 'browser_cache_quic',
    manualCommand: 'chrome://flags/#enable-quic -> Disabled',
  },
  {
    id: 'ipv6-dual-stack',
    domain: 'network',
    title: 'IPv6 Dual-Stack Leak or Outbound IP Rotation on VPN',
    symptomMatch: 'Infinite Verifying loop or Verification failed when VPN is connected',
    whyItHappens:
      'If a page loads via your VPN IPv4 tunnel while challenges.cloudflare.com routes over your ISP IPv6 address (or a rotating proxy changes IPs mid-challenge), Cloudflare rejects the IP mismatch.',
    autoFixModule: 'ipv6_stabilize',
    manualCommand: 'powershell Disable-NetAdapterBinding -Name "*" -ComponentID ms_tcpip6',
  },
  {
    id: 'fingerprint-extensions',
    domain: 'browser',
    title: 'Anti-Fingerprinting & Aggressive Blocker Extensions',
    symptomMatch: 'Turnstile challenge flips to red ! Verification failed after 2-3 seconds',
    whyItHappens:
      'Extensions such as CanvasBlocker, WebGL Defender, Privacy Badger, User-Agent Switchers, Ghostery, or Dark Reader alter browser Canvas/WebGL proofs, triggering bot rejection.',
    autoFixModule: 'extension_audit',
    manualCommand: 'chrome.exe --user-data-dir="%TEMP%\\CleanProfile" --disable-quic --disable-extensions',
  },
  {
    id: 'stale-proxy-winsock',
    domain: 'network',
    title: 'Stale VPN Proxy Entries, Corrupted Winsock, or Low MTU',
    symptomMatch: 'Connection timeout, broken Turnstile widget, or packet drops on VPN',
    whyItHappens:
      'VPN and proxy clients (v2ray, Nekoray, Clash, WireGuard) can leave orphaned WinHTTP/Internet Settings proxies behind or suffer 1500-byte MTU blackholes that drop TLS handshake packets.',
    autoFixModule: 'winsock_proxy_reset',
    manualCommand: 'netsh winhttp reset proxy && netsh winsock reset',
  },
  {
    id: 'hosts-dns-poisoning',
    domain: 'network',
    title: 'DNS Hijacking, ISP Poisoning, or Stale Hosts Overrides',
    symptomMatch: 'Cloudflare widget fails to load or shows Troubleshoot immediately',
    whyItHappens:
      'Poisoned ISP DNS resolvers or leftover hosts file entries hijack challenges.cloudflare.com to loopback or bogus IPs instead of legitimate Cloudflare edge servers.',
    autoFixModule: 'dns_hosts_clean',
    manualCommand: 'ipconfig /flushdns',
  },
  {
    id: 'antivirus-mitm',
    domain: 'security',
    title: 'Antivirus / AdGuard HTTPS SSL Scanning (TLS MITM)',
    symptomMatch: 'Verification failed across all browsers on Windows despite clean VPN/clock',
    whyItHappens:
      'HTTPS decryption modules in Kaspersky, ESET, Avast, AVG, Bitdefender, or AdGuard Desktop replace the TLS handshake with their own JA3/JA4 fingerprint, mismatching Chrome/Edge.',
    autoFixModule: 'tls_cert_repair',
    manualCommand: 'certutil -generateSSTFromWU roots.sst',
  },
  {
    id: 'corrupt-service-worker',
    domain: 'browser',
    title: 'Disabled Hardware Acceleration or Corrupted Service Worker Cache',
    symptomMatch: 'Turnstile fails only in one browser profile while private/safe-mode works',
    whyItHappens:
      'Disabled Hardware Acceleration forces SwiftShader software WebGL rendering, and corrupted Service Worker / GPU caches stall or break Cloudflare challenge scripts.',
    autoFixModule: 'browser_cache_quic',
    manualCommand: 'Delete %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Service Worker',
  },
];
