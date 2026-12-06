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

function validateCSharp5StringsAndBraces(cs: string): void {
  const validEscapes = new Set(['"', '\\', 'r', 'n', 't', '0', "'", 'a', 'b', 'f', 'v', 'x', 'u', 'U']);
  let i = 0;
  let braceDepth = 0;
  const n = cs.length;

  while (i < n) {
    const ch = cs[i];
    const next = i + 1 < n ? cs[i + 1] : '';

    // Line comment
    if (ch === '/' && next === '/') {
      while (i < n && cs[i] !== '\n') i++;
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < n && !(cs[i] === '*' && cs[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    // Verbatim string @"..."
    if (ch === '@' && next === '"') {
      i += 2;
      let closed = false;
      while (i < n) {
        if (cs[i] === '"') {
          if (i + 1 < n && cs[i + 1] === '"') {
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      assert.ok(closed, 'Unclosed C# verbatim string literal');
      continue;
    }
    // Regular string "..."
    if (ch === '"') {
      i++;
      let closed = false;
      while (i < n) {
        if (cs[i] === '\\') {
          const esc = i + 1 < n ? cs[i + 1] : '';
          assert.ok(
            validEscapes.has(esc),
            `Invalid C# escape sequence \\${esc} inside regular string near offset ${i}: ${cs.slice(Math.max(0, i - 25), i + 25)}`
          );
          i += 2;
          continue;
        }
        if (cs[i] === '"') {
          i++;
          closed = true;
          break;
        }
        assert.notEqual(cs[i], '\n', `Unclosed regular C# string literal before newline near offset ${i}`);
        i++;
      }
      assert.ok(closed, 'Unclosed C# regular string literal');
      continue;
    }
    // Char literal '...'
    if (ch === "'") {
      i++;
      if (cs[i] === '\\') i += 2;
      else i++;
      assert.equal(cs[i], "'", `Unclosed C# char literal near offset ${i}`);
      i++;
      continue;
    }

    if (ch === '{') braceDepth++;
    if (ch === '}') braceDepth--;
    assert.ok(braceDepth >= 0, `Negative brace depth at offset ${i}`);
    i++;
  }

  assert.equal(braceDepth, 0, `Unbalanced C# braces: remaining depth=${braceDepth}`);
}

test('generateCSharpDoctorSource v3 outputs valid C# 5 WinForms source with deep root-cause checks', () => {
  const cs = generateCSharpDoctorSource(config);
  validateCSharp5StringsAndBraces(cs);

  assert.ok(cs.includes('namespace CloudflareTurnstileDoctor'));
  assert.ok(cs.includes('EnableSystemTimePrivilege'));
  assert.ok(cs.includes('CheckLiveTlsCertificate'));
  assert.ok(cs.includes('CheckMtuPath'));
  assert.ok(cs.includes('Disable-NetAdapterBinding'));
  assert.ok(cs.includes('Set-NetIPInterface -NlMtuBytes'));
  assert.ok(cs.includes('AlignTimezoneToCountry'));
  assert.ok(cs.includes('ResolveLocalizedExtensionName'));
  assert.ok(cs.includes('Restore_Backup.bat'));
  assert.ok(cs.includes('@"drivers\\etc\\hosts"'));
  assert.ok(cs.includes('@"Google\\Chrome\\User Data"'));
  assert.ok(cs.includes('@"""name""\\s*:\\s*""([^""]+)"""'));
  assert.ok(!/\$"[^"\n]*\{[^"\n]*\}/.test(cs));
  assert.ok(!cs.includes('?.'));
  assert.ok(!cs.includes('nameof('));
  assert.ok(!/\bout\s+var\b/.test(cs));
});

test('generateCSharpDoctorSource respects closeBrowsersAutomatically flag', () => {
  const csFalse = generateCSharpDoctorSource({ ...config, closeBrowsersAutomatically: false });
  assert.ok(csFalse.includes('chkKillBrowsers.Checked = false;'));
  const csTrue = generateCSharpDoctorSource({ ...config, closeBrowsersAutomatically: true });
  assert.ok(csTrue.includes('chkKillBrowsers.Checked = true;'));
});

test('generatePortableCSharpBat places C# source exactly after 16-line header for more +16', () => {
  const bat = generatePortableCSharpBat(config);
  const lines = bat.split('\r\n');
  assert.equal(lines[0], '@echo off');
  assert.equal(lines[9], 'more +16 "%~f0" > "%CS_FILE%"');
  assert.equal(lines[15], 'REM --- C# SOURCE CODE PAYLOAD BELOW ---');
  assert.equal(lines[16], '// Cloudflare Turnstile Doctor v3.0 - Deep Root-Cause Analyzer & Auto-Fixer');
});

test('generateGitHubReleaseWorkflowYml targets windows-latest and outputs exe and bat', () => {
  const yml = generateGitHubReleaseWorkflowYml();
  assert.ok(yml.includes('runs-on: windows-latest'));
  assert.ok(yml.includes('CloudflareDoctor.exe'));
  assert.ok(yml.includes('CloudflareDoctor_Portable_CS.bat'));
  assert.ok(yml.includes('action-gh-release'));
});
