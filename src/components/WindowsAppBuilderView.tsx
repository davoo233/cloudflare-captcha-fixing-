import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, GitBranch, ShieldAlert, Terminal } from 'lucide-react';
import type { RepairModuleId } from '../utils/diagnostics';
import {
  generateCSharpDoctorSource,
  generateGitHubReleaseWorkflowYml,
  generatePortableCSharpBat,
} from '../utils/csharpGenerator';
import {
  REPAIR_MODULES,
  generateBatLauncher,
  generateCleanBrowserLauncherBat,
  generatePowerShellFixer,
  type BrowserTarget,
  type ExecutionMode,
  type WindowsFixConfig,
} from '../utils/windowsScriptGenerator';

interface WindowsAppBuilderViewProps {
  selectedModules: RepairModuleId[];
  onChangeModules: (modules: RepairModuleId[]) => void;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function WindowsAppBuilderView({
  selectedModules,
  onChangeModules,
}: WindowsAppBuilderViewProps) {
  const [browserTarget, setBrowserTarget] = useState<BrowserTarget>('all');
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('gui');
  const [dnsProvider, setDnsProvider] = useState<'cloudflare' | 'google'>('cloudflare');
  const [closeBrowsersAutomatically, setCloseBrowsersAutomatically] = useState(true);
  const [launchCleanBrowserTest, setLaunchCleanBrowserTest] = useState(true);
  const [previewMode, setPreviewMode] = useState<'csharp' | 'powershell' | 'github'>('csharp');
  const [copiedCode, setCopiedCode] = useState(false);
  const [lastDownloaded, setLastDownloaded] = useState<string | null>(null);

  const config: WindowsFixConfig = useMemo(
    () => ({
      modules: selectedModules,
      browserTarget,
      executionMode,
      dnsProvider,
      closeBrowsersAutomatically,
      launchCleanBrowserTest,
    }),
    [
      selectedModules,
      browserTarget,
      executionMode,
      dnsProvider,
      closeBrowsersAutomatically,
      launchCleanBrowserTest,
    ]
  );

  const psPreview = useMemo(() => generatePowerShellFixer(config), [config]);
  const csPreview = useMemo(() => generateCSharpDoctorSource(config), [config]);
  const ghWorkflowPreview = useMemo(() => generateGitHubReleaseWorkflowYml(), []);

  const activePreviewCode =
    previewMode === 'csharp'
      ? csPreview
      : previewMode === 'powershell'
        ? psPreview
        : ghWorkflowPreview;

  const toggleModule = (id: RepairModuleId) => {
    if (selectedModules.includes(id)) {
      onChangeModules(selectedModules.filter((m) => m !== id));
    } else {
      onChangeModules([...selectedModules, id]);
    }
  };

  const allSelected = selectedModules.length === REPAIR_MODULES.length;

  const handleToggleAll = () => {
    if (allSelected) {
      onChangeModules(['ntp_clock_sync', 'dns_hosts_clean', 'browser_cache_quic']);
    } else {
      onChangeModules(REPAIR_MODULES.map((m) => m.id));
    }
  };

  const handleDownloadPortableCSharpBat = () => {
    const content = generatePortableCSharpBat(config);
    downloadTextFile('CloudflareDoctor_Portable_CS.bat', content);
    setLastDownloaded('CloudflareDoctor_Portable_CS.bat');
  };

  const handleDownloadCSharpSource = () => {
    downloadTextFile('CloudflareDoctor.cs', csPreview);
    setLastDownloaded('CloudflareDoctor.cs');
  };

  const handleDownloadBat = () => {
    const content = generateBatLauncher(config);
    downloadTextFile('CloudflareDoctor_AutoFix.bat', content);
    setLastDownloaded('CloudflareDoctor_AutoFix.bat');
  };

  const handleDownloadWorkflow = () => {
    downloadTextFile('release.yml', ghWorkflowPreview);
    setLastDownloaded('release.yml');
  };

  const handleDownloadCleanBrowser = () => {
    const content = generateCleanBrowserLauncherBat();
    downloadTextFile('CleanBrowser_TurnstileTest.bat', content);
    setLastDownloaded('CleanBrowser_TurnstileTest.bat');
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(activePreviewCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Download Actions */}
      <section className="rounded-xl border border-white/[0.08] bg-[#131A26] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-slate-400">
              v3.0 · Deep Root-Cause Analyzer for Verification failed (TLS/MITM, IP Rotation, DoH, MTU, Timezone &amp; Browsers)
            </p>
            <h1 className="text-2xl font-bold text-white [text-wrap:balance]">
              Download Portable Windows App (C# / .bat) &amp; GitHub Release Workflow
            </h1>
            <p className="text-sm leading-7 text-slate-300">
              <span className="font-mono text-slate-200">CloudflareDoctor_Portable_CS.bat</span>{' '}
              compiles the native C# WinForms desktop application using Windows&apos;s built-in
              .NET compiler into <span className="font-mono text-slate-200">CloudflareDoctor.exe</span>{' '}
              with zero SDK installation. Running with Administrator privileges, it detects and
              automatically fixes real causes of{' '}
              <span className="font-mono text-slate-200">Verification failed</span> (antivirus HTTPS
              MITM interception, IPv6/VPN leaks, DNS poisoning, timezone skew, disabled hardware
              acceleration, and extensions) with automatic backup &amp; restore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 lg:max-w-md lg:justify-end">
            <button
              type="button"
              onClick={handleDownloadPortableCSharpBat}
              disabled={selectedModules.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#F38020] px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors duration-150 hover:bg-[#ff943b] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download Portable C# App (.bat)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCSharpSource}
              disabled={selectedModules.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="h-4 w-4" aria-hidden="true" />
              <span>C# Source (.cs)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadBat}
              disabled={selectedModules.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Terminal className="h-4 w-4" aria-hidden="true" />
              <span>PowerShell Edition (.bat)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadWorkflow}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              <span>GitHub Release Workflow (.yml)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCleanBrowser}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0F17] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Clean Safe-Mode Browser (.bat)</span>
            </button>
          </div>
        </div>

        {lastDownloaded && (
          <p className="text-xs font-medium text-emerald-400" role="status">
            Downloaded <span className="font-mono">{lastDownloaded}</span>. Double-click the{' '}
            <span className="font-mono">.bat</span> file on Windows to launch the native utility.
          </p>
        )}
      </section>

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Modules Selection */}
        <section className="lg:col-span-7 rounded-xl border border-white/[0.08] bg-[#131A26]">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Automated Diagnostic &amp; Repair Modules</h2>
              <span className="text-xs text-slate-400 tabular-nums">
                ({selectedModules.length} of {REPAIR_MODULES.length} active)
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleAll}
              className="text-xs font-medium text-[#F38020] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {allSelected ? 'Essential modules only' : 'Select all modules'}
            </button>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {REPAIR_MODULES.map((mod) => {
              const checked = selectedModules.includes(mod.id);
              return (
                <label
                  key={mod.id}
                  className="flex items-start gap-4 px-6 py-4 hover:bg-white/[0.02] cursor-pointer transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(mod.id)}
                    className="mt-1 h-4 w-4 rounded border-white/20 bg-[#0B0F17] accent-[#F38020] cursor-pointer"
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                      <span>{mod.title}</span>
                      <span className="text-xs font-normal text-slate-400">· {mod.impactNote}</span>
                    </div>
                    <p className="text-xs leading-6 text-slate-400">{mod.description}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </section>

        {/* Runtime Options & Live Preview */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-white/[0.08] bg-[#131A26] p-6 space-y-5">
            <h2 className="text-sm font-semibold text-white">Windows App Runtime Options</h2>

            <div className="space-y-2">
              <label htmlFor="exec-mode" className="block text-xs font-medium text-slate-300">
                Windows Interface Mode
              </label>
              <select
                id="exec-mode"
                value={executionMode}
                onChange={(e) => setExecutionMode(e.target.value as ExecutionMode)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#F38020] focus:outline-none"
              >
                <option value="gui">Native Windows Desktop GUI (WinForms)</option>
                <option value="auto_cli">One-Click Automatic Console Execution (CLI)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="browser-target" className="block text-xs font-medium text-slate-300">
                Target Browser for Cache &amp; QUIC Policy Repair
              </label>
              <select
                id="browser-target"
                value={browserTarget}
                onChange={(e) => setBrowserTarget(e.target.value as BrowserTarget)}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#F38020] focus:outline-none"
              >
                <option value="all">All Browsers (Chrome, Edge, Brave, Firefox)</option>
                <option value="chrome">Google Chrome</option>
                <option value="edge">Microsoft Edge</option>
                <option value="brave">Brave Browser</option>
                <option value="firefox">Mozilla Firefox</option>
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="dns-provider" className="block text-xs font-medium text-slate-300">
                Clean Upstream DNS Provider
              </label>
              <select
                id="dns-provider"
                value={dnsProvider}
                onChange={(e) => setDnsProvider(e.target.value as 'cloudflare' | 'google')}
                className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-sm text-white focus:border-[#F38020] focus:outline-none"
              >
                <option value="cloudflare">Cloudflare DNS (1.1.1.1 / 1.0.0.1)</option>
                <option value="google">Google Public DNS (8.8.8.8 / 8.8.4.4)</option>
              </select>
            </div>

            <div className="space-y-3 border-t border-white/[0.06] pt-4">
              <label className="flex items-center gap-3 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={closeBrowsersAutomatically}
                  onChange={(e) => setCloseBrowsersAutomatically(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0B0F17] accent-[#F38020]"
                />
                <span>Close running browsers during cache &amp; policy repair (recommended)</span>
              </label>

              <label className="flex items-center gap-3 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={launchCleanBrowserTest}
                  onChange={(e) => setLaunchCleanBrowserTest(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0B0F17] accent-[#F38020]"
                />
                <span>Launch clean Safe-Mode browser window after repair finishes</span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#131A26] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
              <div className="flex items-center gap-1 rounded-md bg-[#0B0F17] p-0.5 border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setPreviewMode('csharp')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    previewMode === 'csharp'
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  C# WinForms
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('powershell')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    previewMode === 'powershell'
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  PowerShell
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('github')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    previewMode === 'github'
                      ? 'bg-[#1E293B] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  GitHub Release
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopyScript}
                aria-label="Copy source code preview"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy code</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-72 overflow-auto p-4 font-mono text-[11px] leading-5 text-slate-300 bg-[#0B0F17]">
              <code>{activePreviewCode}</code>
            </pre>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#131A26] p-4 text-xs leading-6 text-slate-400">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F38020]" aria-hidden="true" />
            <p>
              If Windows Defender SmartScreen prompts on an unsigned local build, click More info
              and then Run anyway. All source code is open and inspectable above.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
