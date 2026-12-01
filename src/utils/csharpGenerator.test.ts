import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCSharpDoctorSource,
  generatePortableCSharpBat,
  generateGitHubReleaseWorkflowYml,
} from './csharpGenerator';
import type { WindowsFixConfig } from './windowsScriptGenerator';

const config: WindowsFixConfig = {
  modules: [
    'ntp_clock_sync',
    'dns_hosts_clean',
    'winsock_proxy_reset',
    'ipv6_stabilize',
    'tls_cert_repair',
    'browser_cache_quic',
    'extension_audit',
  ],
  browserTarget: 'all',
  executionMode: 'gui',
  dnsProvider: 'cloudflare',
  closeBrowsersAutomatically: true,
  launchCleanBrowserTest: true,
};

test('generateCSharpDoctorSource outputs valid C# 5 WinForms source without C# 6 syntax or invalid escapes', () => {
  const cs = generateCSharpDoctorSource(config);
  assert.ok(cs.includes('namespace CloudflareTurnstileDoctor'));
  assert.ok(cs.includes('Application.Run(new MainForm())'));
  assert.ok(cs.includes('SetSystemTime'));
  assert.ok(cs.includes('Restore_Backup.bat'));
  assert.ok(cs.includes('QuicAllowed'));
  assert.ok(cs.includes('--disable-extensions'));
  assert.ok(cs.includes('@"drivers\\etc\\hosts"'));
  assert.ok(cs.includes('@"Google\\Chrome\\User Data\\Default\\Extensions"'));
  assert.ok(cs.includes('@"""name""\\s*:\\s*""([^""]+)"""'));
  assert.ok(!/\$"[^"\n]*\{[^"\n]*\}/.test(cs));
  assert.ok(!cs.includes('?.'));
  assert.ok(!cs.includes('nameof('));
});

test('generatePortableCSharpBat places C# source exactly after 16-line header for more +16', () => {
  const bat = generatePortableCSharpBat(config);
  const lines = bat.split('\r\n');
  assert.equal(lines[0], '@echo off');
  assert.equal(lines[9], 'more +16 "%~f0" > "%CS_FILE%"');
  assert.equal(lines[15], 'REM --- C# SOURCE CODE PAYLOAD BELOW ---');
  assert.equal(lines[16], '// Cloudflare Turnstile Doctor - Native C# Windows Desktop Application');
});

test('generateGitHubReleaseWorkflowYml targets windows-latest and outputs CloudflareDoctor.exe', () => {
  const yml = generateGitHubReleaseWorkflowYml();
  assert.ok(yml.includes('runs-on: windows-latest'));
  assert.ok(yml.includes('CloudflareDoctor.exe'));
  assert.ok(yml.includes('CloudflareDoctor_Portable_CS.bat'));
  assert.ok(yml.includes('action-gh-release'));
});
