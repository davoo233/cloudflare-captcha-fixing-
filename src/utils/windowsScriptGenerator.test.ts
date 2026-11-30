import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePowerShellFixer,
  generateBatLauncher,
  generateCleanBrowserLauncherBat,
  type WindowsFixConfig,
} from './windowsScriptGenerator';

const sampleConfig: WindowsFixConfig = {
  modules: [
    'ntp_clock_sync',
    'dns_hosts_clean',
    'winsock_proxy_reset',
    'ipv6_stabilize',
    'tls_cert_repair',
    'browser_cache_quic',
    'extension_audit',
  ],
  browserTarget: 'chrome',
  executionMode: 'gui',
  dnsProvider: 'cloudflare',
  closeBrowsersAutomatically: false,
  launchCleanBrowserTest: true,
};

test('generatePowerShellFixer includes all enabled repair blocks and GUI controls', () => {
  const ps = generatePowerShellFixer(sampleConfig);
  assert.ok(ps.includes('w32tm /resync /force'));
  assert.ok(ps.includes('1.1.1.1'));
  assert.ok(ps.includes('netsh winsock reset'));
  assert.ok(ps.includes('DisabledComponents'));
  assert.ok(ps.includes('certutil -generateSSTFromWU'));
  assert.ok(ps.includes('QuicAllowed'));
  assert.ok(ps.includes('System.Windows.Forms.Form'));
  assert.ok(ps.includes("('chrome')"));
});

test('generatePowerShellFixer omits disabled modules and uses CLI mode when configured', () => {
  const minimalConfig: WindowsFixConfig = {
    modules: ['ntp_clock_sync'],
    browserTarget: 'all',
    executionMode: 'auto_cli',
    dnsProvider: 'google',
    closeBrowsersAutomatically: true,
    launchCleanBrowserTest: false,
  };
  const ps = generatePowerShellFixer(minimalConfig);
  assert.ok(ps.includes('w32tm /resync /force'));
  assert.ok(!ps.includes('netsh winsock reset'));
  assert.ok(!ps.includes('System.Windows.Forms.Form'));
  assert.ok(ps.includes('Invoke-CloudflareRepair'));
});

test('generateBatLauncher produces valid polyglot more +9 header before PowerShell payload', () => {
  const bat = generateBatLauncher(sampleConfig);
  const lines = bat.split('\r\n');
  assert.equal(lines[0], '@echo off');
  assert.equal(lines[4], 'more +9 "%~f0" > "%PS_FILE%"');
  assert.equal(lines[8], 'REM --- POWERSHELL PAYLOAD BELOW ---');
  assert.equal(lines[9], '<#');
});

test('generateCleanBrowserLauncherBat includes --disable-quic and clean user-data-dir', () => {
  const cleanBat = generateCleanBrowserLauncherBat();
  assert.ok(cleanBat.includes('--disable-quic'));
  assert.ok(cleanBat.includes('--user-data-dir='));
});
