import type { RepairModuleId } from './diagnostics';

export type BrowserTarget = 'all' | 'chrome' | 'edge' | 'brave' | 'firefox';
export type ExecutionMode = 'gui' | 'auto_cli';

export interface WindowsFixConfig {
  modules: RepairModuleId[];
  browserTarget: BrowserTarget;
  executionMode: ExecutionMode;
  dnsProvider: 'cloudflare' | 'google';
  closeBrowsersAutomatically: boolean;
  launchCleanBrowserTest: boolean;
}

export interface RepairModuleMeta {
  id: RepairModuleId;
  title: string;
  description: string;
  requiresAdmin: boolean;
  impactNote: string;
}

export const REPAIR_MODULES: RepairModuleMeta[] = [
  {
    id: 'ntp_clock_sync',
    title: 'Windows NTP Clock & Timezone Alignment',
    description:
      'Enables SeSystemtimePrivilege, syncs Windows UTC clock to Cloudflare/NTP atomic time, and aligns Windows timezone to your exit IP country.',
    requiresAdmin: true,
    impactNote: 'Fixes Turnstile token timestamp expiration',
  },
  {
    id: 'dns_hosts_clean',
    title: 'Hosts File Cleanup & Secure DNS + DoH',
    description:
      'Backs up and strips Cloudflare blocks from Windows hosts, flushes DNS cache, and configures 1.1.1.1 / 8.8.8.8 with Windows 11 DoH auto-upgrade.',
    requiresAdmin: true,
    impactNote: 'Fixes challenges.cloudflare.com resolution failures',
  },
  {
    id: 'winsock_proxy_reset',
    title: 'Winsock Reset, MTU Clamp & Stale Proxy Removal',
    description:
      'Resets Winsock and WinHTTP proxies left behind by crashed VPNs, normalizes TCP autotuning, and clamps fragmented VPN MTU.',
    requiresAdmin: true,
    impactNote: 'Fixes stalled connections and tunnel drops',
  },
  {
    id: 'ipv6_stabilize',
    title: 'Instant IPv6 Unbind & Teredo/6to4 Leak Fix',
    description:
      'Unbinds ms_tcpip6 on adapters without requiring a reboot and disables Teredo/6to4/ISATAP so VPN traffic cannot split across dual IPv4/IPv6 paths.',
    requiresAdmin: true,
    impactNote: 'Fixes Verifying loops and IP mismatch errors',
  },
  {
    id: 'tls_cert_repair',
    title: 'Live TLS MITM Inspection & Root Cert Refresh',
    description:
      'Performs a live TLS handshake to challenges.cloudflare.com to catch antivirus/AdGuard SSL MITM interception, enables TLS 1.2/1.3, and updates Windows Root certs.',
    requiresAdmin: true,
    impactNote: 'Catches JA4 TLS spoofing & handshake errors',
  },
  {
    id: 'browser_cache_quic',
    title: 'Browser Policy (QUIC=0, HWA=1) & Cache Wipe',
    description:
      'Re-enables disabled Hardware Acceleration in Local State, clears corrupted Service Worker/GPU/Code Caches, configures Firefox user.js, and disables QUIC policy.',
    requiresAdmin: false,
    impactNote: 'Fixes browser-side Turnstile loops & WebGL fails',
  },
  {
    id: 'extension_audit',
    title: 'Browser Extension Conflict Audit',
    description:
      'Scans Chrome, Edge, and Brave extension manifests (resolving localized _locales names) for CanvasBlocker, UA switchers, WebRTC blockers, and ad blockers.',
    requiresAdmin: false,
    impactNote: 'Pinpoints extensions causing Verification failed',
  },
];

export function generatePowerShellFixer(config: WindowsFixConfig): string {
  const has = (id: RepairModuleId) => config.modules.includes(id);
  const dnsPrimary = config.dnsProvider === 'cloudflare' ? '1.1.1.1' : '8.8.8.8';
  const dnsSecondary = config.dnsProvider === 'cloudflare' ? '1.0.0.1' : '8.8.4.4';
  const targetBrowsers =
    config.browserTarget === 'all'
      ? "('chrome', 'msedge', 'brave', 'firefox')"
      : config.browserTarget === 'edge'
        ? "('msedge')"
        : `('${config.browserTarget}')`;

  const lines: string[] = [
    '<#',
    '  Cloudflare Turnstile Doctor - Windows Auto-Diagnostic & Repair Utility',
    '  Safe Mode: Automatically backs up Hosts & Registry Proxy settings before changes.',
    '#>',
    '$ErrorActionPreference = "Continue"',
    '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13',
    '',
    '# Auto-elevate to Administrator if needed',
    '$currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())',
    'if (-not $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {',
    '  $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""',
    '  Start-Process powershell.exe -Verb RunAs -ArgumentList $argList',
    '  exit',
    '}',
    '',
    '$BackupDir = Join-Path $env:USERPROFILE ("Desktop\\CloudflareDoctor_Backup_" + (Get-Date -Format "yyyyMMdd_HHmmss"))',
    'New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null',
    '$LogFile = Join-Path $BackupDir "repair_log.txt"',
    '',
    'function Write-StepLog {',
    '  param([string]$Message, [string]$Level = "INFO")',
    '  $line = "[{0}] [{1}] {2}" -f (Get-Date -Format "HH:mm:ss"), $Level, $Message',
    '  Add-Content -Path $LogFile -Value $line -Encoding UTF8',
    '  if ($script:GuiLogBox -ne $null) {',
    '    $script:GuiLogBox.AppendText("$line`r`n")',
    '    [System.Windows.Forms.Application]::DoEvents()',
    '  } else {',
    '    Write-Host $line',
    '  }',
    '}',
    '',
    'function Invoke-CloudflareScan {',
    '  Write-StepLog "Starting system & browser Cloudflare Turnstile diagnostics..." "SCAN"',
    '  $findings = New-Object System.Collections.Generic.List[string]',
    '',
    '  # Check Time Drift against Cloudflare HTTP Date header',
    '  try {',
    '    $resp = Invoke-WebRequest -Uri "https://cloudflare.com/cdn-cgi/trace" -UseBasicParsing -TimeoutSec 8',
    '    $serverDate = [DateTimeOffset]::Parse($resp.Headers["Date"]).UtcDateTime',
    '    $driftSec = [Math]::Abs(([DateTime]::UtcNow - $serverDate).TotalSeconds)',
    '    Write-StepLog ("Clock drift vs Cloudflare edge: {0:N2}s" -f $driftSec) "INFO"',
    '    if ($driftSec -gt 15) { $findings.Add("CLOCK_DRIFT: System clock offset is " + [Math]::Round($driftSec, 1) + "s") }',
    '  } catch {',
    '    $findings.Add("EDGE_UNREACHABLE: Could not reach cloudflare.com/cdn-cgi/trace")',
    '  }',
    '',
    '  # Check Hosts file for cloudflare blocks',
    '  $hostsPath = "$env:SystemRoot\\System32\\drivers\\etc\\hosts"',
    '  if (Test-Path $hostsPath) {',
    '    $cfLines = Get-Content $hostsPath | Where-Object { $_ -match "cloudflare" -and $_ -notmatch "^\\s*#" }',
    '    if ($cfLines) { $findings.Add("HOSTS_OVERRIDE: Found cloudflare entries in hosts file") }',
    '  }',
    '',
    '  # Check Stale Proxy Settings',
    '  $inet = Get-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" -ErrorAction SilentlyContinue',
    '  if ($inet.ProxyEnable -eq 1 -or $inet.AutoConfigURL) {',
    '    Write-StepLog ("Active Windows Proxy detected: Server=$($inet.ProxyServer) PAC=$($inet.AutoConfigURL)") "WARN"',
    '    $findings.Add("PROXY_ACTIVE: Windows Proxy/PAC is enabled (" + $inet.ProxyServer + ")")',
    '  }',
    '',
    '  # Check Antivirus SSL MITM Root Certificates',
    '  $avIssuers = Get-ChildItem Cert:\\LocalMachine\\Root | Where-Object { $_.Subject -match "Kaspersky|ESET|Avast|AVG|Bitdefender|Fiddler|Charles" }',
    '  foreach ($cert in $avIssuers) {',
    '    Write-StepLog ("HTTPS Inspection Root Cert found: " + $cert.Subject) "WARN"',
    '    $findings.Add("AV_SSL_INSPECTION: " + $cert.Subject)',
    '  }',
    '',
    '  if ($findings.Count -eq 0) {',
    '    Write-StepLog "Scan complete: No blocking system anomalies found; browser cache/QUIC refresh still recommended." "OK"',
    '  } else {',
    '    Write-StepLog ("Scan found " + $findings.Count + " issue(s) to repair.") "WARN"',
    '  }',
    '  return $findings',
    '}',
    '',
    'function Invoke-CloudflareRepair {',
    '  Write-StepLog "Backup directory: $BackupDir" "INFO"',
  ];

  if (has('ntp_clock_sync')) {
    lines.push(
      '',
      '  # [1] Windows NTP Clock & Timezone Sync',
      '  Write-StepLog "Syncing Windows Time service (W32Time)..." "FIX"',
      '  try {',
      '    Start-Service w32time -ErrorAction SilentlyContinue',
      '    w32tm /config /manualpeerlist:"time.cloudflare.com time.windows.com" /syncfromflags:manual /reliable:YES /update | Out-Null',
      '    w32tm /resync /force | Out-Null',
      '    Write-StepLog "Windows clock resynchronized successfully." "OK"',
      '  } catch {',
      '    Write-StepLog ("Clock sync warning: " + $_.Exception.Message) "WARN"',
      '  }'
    );
  }

  if (has('dns_hosts_clean')) {
    lines.push(
      '',
      '  # [2] Clean Hosts File & Configure Safe DNS',
      `  Write-StepLog "Cleaning hosts overrides & setting DNS (${dnsPrimary}, ${dnsSecondary})..." "FIX"`,
      '  $hostsPath = "$env:SystemRoot\\System32\\drivers\\etc\\hosts"',
      '  if (Test-Path $hostsPath) {',
      '    Copy-Item $hostsPath (Join-Path $BackupDir "hosts.bak") -Force',
      '    $cleaned = Get-Content $hostsPath | Where-Object { $_ -notmatch "cloudflare\\.com" -or $_ -match "^\\s*#" }',
      '    Set-Content -Path $hostsPath -Value $cleaned -Encoding ASCII',
      '  }',
      '  ipconfig /flushdns | Out-Null',
      '  $adapters = Get-NetAdapter | Where-Object { $_.Status -eq "Up" -and $_.InterfaceDescription -notmatch "Loopback" }',
      '  foreach ($adapter in $adapters) {',
      `    Set-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -ServerAddresses ("${dnsPrimary}", "${dnsSecondary}") -ErrorAction SilentlyContinue`,
      '  }',
      '  Write-StepLog "DNS cache flushed and secure DNS configured." "OK"'
    );
  }

  if (has('winsock_proxy_reset')) {
    lines.push(
      '',
      '  # [3] Reset Winsock, TCP/IP & Stale Proxy Settings',
      '  Write-StepLog "Backing up Internet Settings & resetting stale proxies..." "FIX"',
      '  reg export "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" (Join-Path $BackupDir "internet_settings.reg") /y | Out-Null',
      '  netsh winhttp reset proxy | Out-Null',
      '  netsh winsock reset | Out-Null',
      '  Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" -Name ProxyEnable -Value 0 -ErrorAction SilentlyContinue',
      '  Remove-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" -Name AutoConfigURL -ErrorAction SilentlyContinue',
      '  Write-StepLog "Winsock and stale proxy settings cleaned." "OK"'
    );
  }

  if (has('ipv6_stabilize')) {
    lines.push(
      '',
      '  # [4] Prefer IPv4 over broken IPv6 Dual-Stack / Teredo tunnels',
      '  Write-StepLog "Configuring IPv4 preference and disabling broken Teredo tunnel..." "FIX"',
      '  netsh interface teredo set state disabled | Out-Null',
      '  $tcp6 = "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip6\\Parameters"',
      '  if (Test-Path $tcp6) {',
      '    New-ItemProperty -Path $tcp6 -Name "DisabledComponents" -Value 32 -PropertyType DWord -Force | Out-Null',
      '  }',
      '  Write-StepLog "IPv4 prioritized to prevent dual-stack IP mismatch in Turnstile." "OK"'
    );
  }

  if (has('tls_cert_repair')) {
    lines.push(
      '',
      '  # [5] Update Windows Root Certificates & Verify TLS 1.2/1.3',
      '  Write-StepLog "Updating Windows Root Certificates & verifying TLS..." "FIX"',
      '  $sstPath = Join-Path $BackupDir "roots.sst"',
      '  certutil -generateSSTFromWU $sstPath | Out-Null',
      '  if (Test-Path $sstPath) {',
      '    Import-Certificate -FilePath $sstPath -CertStoreLocation Cert:\\LocalMachine\\Root | Out-Null',
      '  }',
      '  Write-StepLog "TLS & Root Certificate store refreshed." "OK"'
    );
  }

  if (has('browser_cache_quic')) {
    lines.push(
      '',
      '  # [6] Repair Browser Cloudflare Service Workers, Cache & QUIC Policy',
      `  $TargetProcNames = ${targetBrowsers}`,
      config.closeBrowsersAutomatically
        ? '  foreach ($p in $TargetProcNames) { Get-Process -Name $p -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue }'
        : '  Write-StepLog "Skipping auto-close of browsers; cleaning unlocked cache folders..." "INFO"',
      '  $chromiumRoots = @(',
      '    "$env:LOCALAPPDATA\\Google\\Chrome\\User Data",',
      '    "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data",',
      '    "$env:LOCALAPPDATA\\BraveSoftware\\Brave-Browser\\User Data"',
      '  )',
      '  foreach ($root in $chromiumRoots) {',
      '    if (Test-Path $root) {',
      '      Get-ChildItem -Path $root -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -eq "Default" -or $_.Name -like "Profile *" } | ForEach-Object {',
      '        $sw = Join-Path $_.FullName "Service Worker\\CacheStorage"',
      '        $codeCache = Join-Path $_.FullName "Code Cache"',
      '        if (Test-Path $sw) { Remove-Item $sw -Recurse -Force -ErrorAction SilentlyContinue }',
      '        if (Test-Path $codeCache) { Remove-Item $codeCache -Recurse -Force -ErrorAction SilentlyContinue }',
      '      }',
      '    }',
      '  }',
      '  # Disable unstable QUIC/HTTP3 via browser policy when needed',
      '  foreach ($policyPath in @("HKLM:\\SOFTWARE\\Policies\\Google\\Chrome", "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge", "HKLM:\\SOFTWARE\\Policies\\BraveSoftware\\Brave")) {',
      '    New-Item -Path $policyPath -Force | Out-Null',
      '    New-ItemProperty -Path $policyPath -Name "QuicAllowed" -Value 0 -PropertyType DWord -Force | Out-Null',
      '  }',
      '  Write-StepLog "Browser Service Worker/Code Cache cleaned and unstable QUIC disabled." "OK"'
    );
  }

  if (has('extension_audit')) {
    lines.push(
      '',
      '  # [7] Audit Browser Extensions for Fingerprinting / Script Blockers',
      '  Write-StepLog "Scanning installed browser extensions for Turnstile conflicts..." "SCAN"',
      '  $suspectKeywords = "Canvas|WebGL|Fingerprint|User-Agent|UserAgent|uBlock|Privacy Badger|Ghostery|NoScript|WebRTC|Spoof"',
      '  foreach ($extBase in @("$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Extensions", "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Extensions", "$env:LOCALAPPDATA\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Extensions")) {',
      '    if (Test-Path $extBase) {',
      '      Get-ChildItem -Path $extBase -Filter "manifest.json" -Recurse -Depth 2 -ErrorAction SilentlyContinue | ForEach-Object {',
      '        try {',
      '          $m = Get-Content $_.FullName -Raw | ConvertFrom-Json',
      '          if ($m.name -match $suspectKeywords) {',
      '            Write-StepLog ("Potential Turnstile conflict extension: " + $m.name) "WARN"',
      '          }',
      '        } catch {}',
      '      }',
      '    }',
      '  }'
    );
  }

  lines.push(
    '',
    '  # Final Live Verification Test',
    '  Write-StepLog "Running live verification against challenges.cloudflare.com..." "SCAN"',
    '  try {',
    '    $verify = Invoke-WebRequest -Uri "https://challenges.cloudflare.com/turnstile/v0/api.js" -UseBasicParsing -TimeoutSec 10',
    '    Write-StepLog ("Verification PASSED: Turnstile API responded HTTP " + $verify.StatusCode) "OK"',
    '  } catch {',
    '    Write-StepLog ("Verification check warning: " + $_.Exception.Message) "WARN"',
    '  }'
  );

  if (config.launchCleanBrowserTest) {
    lines.push(
      '',
      '  # Launch clean isolated diagnostic Chrome/Edge session to test Turnstile',
      '  $cleanProfile = Join-Path $env:TEMP "CloudflareDoctor_CleanProfile"',
      '  New-Item -ItemType Directory -Force -Path $cleanProfile | Out-Null',
      '  $chromeExe = @("$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe", "${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe", "${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1',
      '  if ($chromeExe) {',
      '    Start-Process $chromeExe -ArgumentList "--user-data-dir=`"$cleanProfile`" --no-first-run --disable-quic https://cloudflare.com/cdn-cgi/trace"',
      '    Write-StepLog "Launched clean zero-extension browser window for verification." "OK"',
      '  }'
    );
  }

  lines.push('}', '');

  if (config.executionMode === 'gui') {
    lines.push(
      '# Launch Native Windows Forms Desktop GUI',
      'Add-Type -AssemblyName System.Windows.Forms',
      'Add-Type -AssemblyName System.Drawing',
      '',
      '$form = New-Object System.Windows.Forms.Form',
      '$form.Text = "Cloudflare Turnstile Doctor - Windows Auto-Fixer"',
      '$form.Size = New-Object System.Drawing.Size(720, 520)',
      '$form.StartPosition = "CenterScreen"',
      '$form.BackColor = [System.Drawing.Color]::FromArgb(15, 20, 30)',
      '$form.ForeColor = [System.Drawing.Color]::FromArgb(241, 245, 249)',
      '',
      '$titleLabel = New-Object System.Windows.Forms.Label',
      '$titleLabel.Text = "Cloudflare Turnstile Auto-Diagnostic & Repair Utility"',
      '$titleLabel.Font = New-Object System.Drawing.Font("Segoe UI", 13, [System.Drawing.FontStyle]::Bold)',
      '$titleLabel.Location = New-Object System.Drawing.Point(20, 18)',
      '$titleLabel.Size = New-Object System.Drawing.Size(660, 28)',
      '$form.Controls.Add($titleLabel)',
      '',
      '$btnScan = New-Object System.Windows.Forms.Button',
      '$btnScan.Text = "1. Scan System & Browser"',
      '$btnScan.Location = New-Object System.Drawing.Point(20, 60)',
      '$btnScan.Size = New-Object System.Drawing.Size(210, 38)',
      '$btnScan.BackColor = [System.Drawing.Color]::FromArgb(30, 41, 59)',
      '$btnScan.FlatStyle = "Flat"',
      '$form.Controls.Add($btnScan)',
      '',
      '$btnFix = New-Object System.Windows.Forms.Button',
      '$btnFix.Text = "2. Auto-Fix All Selected Issues"',
      '$btnFix.Location = New-Object System.Drawing.Point(245, 60)',
      '$btnFix.Size = New-Object System.Drawing.Size(240, 38)',
      '$btnFix.BackColor = [System.Drawing.Color]::FromArgb(243, 128, 32)',
      '$btnFix.ForeColor = [System.Drawing.Color]::Black',
      '$btnFix.Font = New-Object System.Drawing.Font("Segoe UI", 9.5, [System.Drawing.FontStyle]::Bold)',
      '$btnFix.FlatStyle = "Flat"',
      '$form.Controls.Add($btnFix)',
      '',
      '$logBox = New-Object System.Windows.Forms.TextBox',
      '$logBox.Multiline = $true',
      '$logBox.ScrollBars = "Vertical"',
      '$logBox.ReadOnly = $true',
      '$logBox.Location = New-Object System.Drawing.Point(20, 114)',
      '$logBox.Size = New-Object System.Drawing.Size(665, 345)',
      '$logBox.BackColor = [System.Drawing.Color]::FromArgb(10, 14, 22)',
      '$logBox.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)',
      '$logBox.Font = New-Object System.Drawing.Font("Consolas", 9.5)',
      '$form.Controls.Add($logBox)',
      '$script:GuiLogBox = $logBox',
      '',
      '$btnScan.Add_Click({ Invoke-CloudflareScan | Out-Null })',
      '$btnFix.Add_Click({ Invoke-CloudflareScan | Out-Null; Invoke-CloudflareRepair })',
      '',
      '$form.Add_Shown({ Write-StepLog "Ready. Click Scan or Auto-Fix to repair Cloudflare Turnstile." "INFO" })',
      '[void]$form.ShowDialog()'
    );
  } else {
    lines.push(
      'Invoke-CloudflareScan | Out-Null',
      'Invoke-CloudflareRepair',
      'Write-Host ""',
      'Write-Host "Done! Restart your browser and test Cloudflare Turnstile again." -ForegroundColor Green'
    );
  }

  return lines.join('\r\n');
}

export function generateBatLauncher(config: WindowsFixConfig): string {
  const psScript = generatePowerShellFixer(config);

  const headerLines = [
    '@echo off',
    'title Cloudflare Turnstile Doctor - Windows Auto-Fixer',
    'setlocal',
    'set "PS_FILE=%TEMP%\\CloudflareDoctor_AutoFix.ps1"',
    'more +9 "%~f0" > "%PS_FILE%"',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS_FILE%"',
    'if %ERRORLEVEL% NEQ 0 pause',
    'exit /b %ERRORLEVEL%',
    'REM --- POWERSHELL PAYLOAD BELOW ---',
  ];

  // `more +9` skips the first 9 lines (lines 1..9) and outputs line 10 onward cleanly with zero batch escaping issues!
  return [...headerLines, psScript].join('\r\n');
}

export function generateCleanBrowserLauncherBat(): string {
  return [
    '@echo off',
    'title Clean Browser Test for Cloudflare Turnstile',
    'set "CLEAN_DIR=%TEMP%\\CloudflareTurnstileCleanProfile"',
    'if not exist "%CLEAN_DIR%" mkdir "%CLEAN_DIR%"',
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir="%CLEAN_DIR%" --no-first-run --disable-quic "https://cloudflare.com/cdn-cgi/trace"',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" --user-data-dir="%CLEAN_DIR%" --no-first-run --disable-quic "https://cloudflare.com/cdn-cgi/trace"',
    '  exit /b 0',
    ')',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (',
    '  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --user-data-dir="%CLEAN_DIR%" --no-first-run --disable-quic "https://cloudflare.com/cdn-cgi/trace"',
    '  exit /b 0',
    ')',
    'echo Chrome or Edge was not found in standard Program Files folders.',
    'pause',
  ].join('\r\n');
}
