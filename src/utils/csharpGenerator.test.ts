import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCSharpDoctorSource,
  generatePortableCSharpBat,
  generateGitHubReleaseWorkflowYml,
} from './csharpGenerator';
import type { WindowsFixConfig } from './windowsScriptGenerator';

const config: WindowsFixConfig = {
  modules: ['ntp_clock_sync', 'dns_hosts_clean', 'winsock_proxy_reset', 'browser_cache_quic'],
  browserTarget: 'all',
  executionMode: 'gui',
  dnsProvider: 'cloudflare',
  closeBrowsersAutomatically: true,
  launchCleanBrowserTest: true,
};

test('generateCSharpDoctorSource outputs valid C# 5 WinForms source without C# 6 interpolation or invalid escapes', () => {
  const cs = generateCSharpDoctorSource(config);
  assert.ok(cs.includes('namespace CloudflareTurnstileDoctor'));
  assert.ok(cs.includes('Application.Run(new MainForm())'));
  assert.ok(cs.includes('w32tm'));
  assert.ok(cs.includes('QuicAllowed'));
  assert.ok(cs.includes('@"""name""\\s*:\\s*""([^""]+)"""'));
  assert.ok(!cs.includes('$"'));
  assert.ok(!cs.includes('"\\"name\\"\\s'));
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
  assert.ok(yml.includes('action-gh-release'));
});
