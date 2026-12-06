import { AlertTriangle, CheckCircle2, Download, Play, RotateCw, XCircle } from 'lucide-react';
import type { LiveScanBundle } from '../utils/browserProbe';
import {
  synthesizeDiagnosis,
  type DiagnosticStatus,
  type RepairModuleId,
  type SymptomType,
} from '../utils/diagnostics';
import { REPAIR_MODULES } from '../utils/windowsScriptGenerator';

interface LiveDiagnosticViewProps {
  scanResult: LiveScanBundle | null;
  isScanning: boolean;
  progressText: string;
  symptom: SymptomType;
  onSymptomChange: (symptom: SymptomType) => void;
  onRunScan: () => void;
  onApplyToBuilder: (recommendedModules: RepairModuleId[]) => void;
}

const SYMPTOM_OPTIONS: Array<{ id: SymptomType; label: string; hint: string }> = [
  {
    id: 'stuck_verifying',
    label: 'Stuck on Verifying...',
    hint: 'Endless spinner or "Verifying... Stuck? Troubleshoot" message',
  },
  {
    id: 'failed_loop',
    label: 'Verification failed Loop',
    hint: 'Red exclamation badge ("! Verification failed") or infinite challenge reset',
  },
  {
    id: 'network_error',
    label: 'Widget Fails to Load',
    hint: 'Blank challenge box, script timeout, or connection blocked error',
  },
];

function StatusIndicator({ status }: { status: DiagnosticStatus }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Pass</span>
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Warning</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Failed</span>
    </span>
  );
}

export function LiveDiagnosticView({
  scanResult,
  isScanning,
  progressText,
  symptom,
  onSymptomChange,
  onRunScan,
  onApplyToBuilder,
}: LiveDiagnosticViewProps) {
  const summary = scanResult ? synthesizeDiagnosis(scanResult.checks, symptom) : null;

  return (
    <div className="space-y-10">
      {/* Primary Hero / Focal Anchor */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-8 flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#131A26] p-6 sm:p-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-slate-400">
              Cloudflare Turnstile Troubleshooter · Windows 10 &amp; 11 · Chrome, Edge, Brave &amp; Firefox
            </p>
            <h1 className="text-2xl font-bold leading-snug text-white sm:text-3xl [text-wrap:balance]">
              Diagnose &amp; Auto-Fix Cloudflare Turnstile Captcha Failures on Windows
            </h1>
            <p className="max-w-2xl text-sm leading-7 text-slate-300">
              Run a live browser and network check for clock drift, DNS hijacking, IPv6/VPN
              conflicts, WebGL/Canvas blocking, and storage locks — then download the native
              Windows C# Doctor utility to repair system, TLS, network, and browser settings
              automatically.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            <div>
              <span className="mb-2 block text-xs font-medium text-slate-400">
                Failure pattern you are seeing:
              </span>
              <div
                role="radiogroup"
                aria-label="Cloudflare symptom type"
                className="flex flex-wrap items-center gap-2 rounded-lg bg-[#0B0F17] p-1.5 border border-white/[0.06]"
              >
                {SYMPTOM_OPTIONS.map((opt) => {
                  const active = symptom === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onSymptomChange(opt.id)}
                      className={`rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#1E293B] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-400">
                {SYMPTOM_OPTIONS.find((o) => o.id === symptom)?.hint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onRunScan}
                disabled={isScanning}
                className="inline-flex items-center gap-2 rounded-lg bg-[#F38020] px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-[#ff943b] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isScanning ? (
                  <RotateCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isScanning ? 'Scanning system...' : 'Run Live Browser & Network Scan'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onApplyToBuilder(
                    summary?.recommendedModules || [
                      'ntp_clock_sync',
                      'dns_hosts_clean',
                      'winsock_proxy_reset',
                      'ipv6_stabilize',
                      'browser_cache_quic',
                    ]
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Build &amp; Download Windows App</span>
              </button>
            </div>

            {isScanning && progressText && (
              <p className="text-xs font-medium text-[#F38020]" aria-live="polite">
                {progressText}
              </p>
            )}
          </div>
        </div>

        {/* Reference Error Panel */}
        <div className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#131A26] p-6">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-white">Target Error Pattern</h2>
            <p className="text-xs leading-6 text-slate-400">
              When Cloudflare Turnstile stalls on Verifying... or displays Verification failed, the
              culprit is typically system clock skew, TLS MITM inspection, VPN IPv6/IP rotation,
              broken QUIC/HTTP3, or conflicting browser extensions.
            </p>
          </div>

          <div className="my-5 overflow-hidden rounded-lg border border-white/10 bg-[#0B0F17] p-3">
            <img
              src="/assets/aistudio/Screenshot_80_77d0a91f.png"
              alt="Cloudflare Turnstile Verification failed Troubleshoot error widget"
              referrerPolicy="no-referrer"
              className="mx-auto h-auto w-full max-w-[300px] rounded object-contain"
            />
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs text-slate-400">
            <span>Last scan</span>
            <span className="font-mono tabular-nums text-slate-200">
              {scanResult ? scanResult.scannedAt : '---'}
            </span>
          </div>
        </div>
      </section>

      {/* Diagnostic Results Section */}
      {!scanResult && !isScanning && (
        <section className="rounded-xl border border-white/[0.08] bg-[#131A26] p-8 text-center">
          <h2 className="text-base font-semibold text-white">Ready to Inspect Browser &amp; Network</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
            Click &ldquo;Run Live Browser &amp; Network Scan&rdquo; to verify UTC clock accuracy,{' '}
            <span className="font-mono text-slate-300">challenges.cloudflare.com</span>{' '}
            reachability, WebGL hardware acceleration, storage state, and HTTP Client Hints.
          </p>
        </section>
      )}

      {scanResult && summary && (
        <section className="space-y-6" aria-label="Live scan results">
          {/* Diagnosis Summary Banner */}
          <div className="rounded-xl border border-white/[0.08] bg-[#131A26] p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span
                    className={
                      summary.overallState === 'critical'
                        ? 'font-semibold text-rose-400'
                        : summary.overallState === 'warning'
                          ? 'font-semibold text-amber-400'
                          : 'font-semibold text-emerald-400'
                    }
                  >
                    {summary.overallState === 'critical'
                      ? 'Critical issue detected'
                      : summary.overallState === 'warning'
                        ? 'Optimization warnings found'
                        : 'Browser environment healthy'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Pass: {summary.passCount}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Warn: {summary.warnCount}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Fail: {summary.failCount}</span>
                </div>
                <h2 className="text-lg font-bold text-white">{summary.primarySuspectTitle}</h2>
                <p className="text-sm leading-7 text-slate-300">{summary.primarySuspectReason}</p>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => onApplyToBuilder(summary.recommendedModules)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#F38020] px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-[#ff943b] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Build Windows App ({summary.recommendedModules.length} modules)</span>
                </button>
              </div>
            </div>

            {summary.recommendedModules.length > 0 && (
              <div className="mt-5 border-t border-white/[0.06] pt-4 text-xs text-slate-400">
                <span>Recommended automated repair modules: </span>
                <span className="text-slate-200">
                  {summary.recommendedModules
                    .map((id) => REPAIR_MODULES.find((m) => m.id === id)?.title || id)
                    .join(' · ')}
                </span>
              </div>
            )}
          </div>

          {/* High-Density Telemetry Table */}
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#131A26]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] px-6 py-4">
              <h3 className="text-sm font-semibold text-white">Live Browser &amp; Network Telemetry</h3>
              {scanResult.serverInspect && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span>Observed IP:</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {scanResult.serverInspect.observedIp}
                  </span>
                  {scanResult.serverProbe?.trace.data?.colo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Edge Colo:</span>
                      <span className="font-mono text-slate-200">
                        {scanResult.serverProbe.trace.data.colo}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.06] bg-[#0B0F17]/60 text-xs text-slate-400">
                  <tr>
                    <th className="px-6 py-3 font-medium">Check</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Measured</th>
                    <th className="px-6 py-3 font-medium">Technical Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {scanResult.checks.map((check) => (
                    <tr key={check.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-100 whitespace-nowrap">
                        {check.title}
                      </td>
                      <td className="px-4 py-4">
                        <StatusIndicator status={check.status} />
                      </td>
                      <td className="px-4 py-4 font-mono text-xs tabular-nums text-slate-300 whitespace-nowrap">
                        {check.measuredValue}
                      </td>
                      <td className="px-6 py-4 text-xs leading-6 text-slate-300 min-w-[260px]">
                        {check.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
