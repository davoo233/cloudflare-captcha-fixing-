import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateClockDrift,
  evaluateBrowserChecks,
  evaluateServerProbe,
  synthesizeDiagnosis,
  type BrowserEnvInput,
} from './diagnostics';

function makeHealthyEnv(): BrowserEnvInput {
  return {
    webdriver: false,
    cookiesEnabled: true,
    localStorageAvailable: true,
    sessionStorageAvailable: true,
    indexedDbAvailable: true,
    webglAvailable: true,
    webglRenderer: 'ANGLE (NVIDIA GeForce RTX 3060 Direct3D11)',
    canvasHashOk: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0',
    userAgentPlatformHint: 'Windows',
    platform: 'Win32',
    timezone: 'America/New_York',
    language: 'en-US',
    hardwareConcurrency: 8,
    deviceMemory: 8,
    clientTurnstileScriptOk: true,
    clientTurnstileLatencyMs: 320,
    clientTraceOk: true,
    clientTraceCountry: 'US',
  };
}

test('evaluateClockDrift classifies <15s as pass and >45s as fail', () => {
  const passCheck = evaluateClockDrift(1_000_000, 1_002_000, 100);
  assert.equal(passCheck.status, 'pass');
  assert.deepEqual(passCheck.recommendedModules, []);

  const warnCheck = evaluateClockDrift(1_000_000, 1_025_000, 100);
  assert.equal(warnCheck.status, 'warn');
  assert.ok(warnCheck.recommendedModules.includes('ntp_clock_sync'));

  const failCheck = evaluateClockDrift(1_000_000, 1_060_000, 100);
  assert.equal(failCheck.status, 'fail');
  assert.ok(failCheck.recommendedModules.includes('ntp_clock_sync'));
});

test('evaluateBrowserChecks flags blocked Turnstile script, webdriver, and blocked canvas', () => {
  const env = makeHealthyEnv();
  env.clientTurnstileScriptOk = false;
  env.webdriver = true;
  env.canvasHashOk = false;

  const checks = evaluateBrowserChecks(env);
  const scriptCheck = checks.find((c) => c.id === 'client-turnstile-script');
  const driverCheck = checks.find((c) => c.id === 'webdriver-flag');
  const canvasCheck = checks.find((c) => c.id === 'canvas-webgl');

  assert.equal(scriptCheck?.status, 'fail');
  assert.equal(driverCheck?.status, 'fail');
  assert.equal(canvasCheck?.status, 'fail');
  assert.ok(canvasCheck?.recommendedModules.includes('extension_audit'));
});

test('evaluateServerProbe parses trace and DoH results properly', () => {
  const checks = evaluateServerProbe({
    trace: {
      ok: true,
      status: 200,
      latencyMs: 145,
      error: null,
      data: { colo: 'FRA', tls: 'TLSv1.3', warp: 'off' },
    },
    turnstileScript: {
      ok: true,
      status: 200,
      latencyMs: 160,
      error: null,
    },
    dnsOverHttps: {
      ok: true,
      latencyMs: 90,
      resolvedIps: ['104.18.94.41'],
      error: null,
    },
  });

  assert.equal(checks.length, 2);
  assert.equal(checks[0].status, 'pass');
  assert.equal(checks[1].status, 'pass');
});

test('synthesizeDiagnosis aggregates critical failures and recommended Windows modules', () => {
  const env = makeHealthyEnv();
  env.cookiesEnabled = false;
  const checks = [
    evaluateClockDrift(1_000_000, 1_070_000, 40),
    ...evaluateBrowserChecks(env),
  ];

  const summary = synthesizeDiagnosis(checks, 'stuck_verifying');
  assert.equal(summary.overallState, 'critical');
  assert.ok(summary.failCount >= 2);
  assert.ok(summary.recommendedModules.includes('ntp_clock_sync'));
  assert.ok(summary.recommendedModules.includes('browser_cache_quic'));
  assert.ok(summary.recommendedModules.includes('ipv6_stabilize'));
});
