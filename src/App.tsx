import { useCallback, useEffect, useState } from 'react';
import { CausesExplorerView } from './components/CausesExplorerView';
import { Header, type AppTab } from './components/Header';
import { LiveDiagnosticView } from './components/LiveDiagnosticView';
import { WindowsAppBuilderView } from './components/WindowsAppBuilderView';
import { runFullLiveDiagnostic, type LiveScanBundle } from './utils/browserProbe';
import type { RepairModuleId, SymptomType } from './utils/diagnostics';

const DEFAULT_MODULES: RepairModuleId[] = [
  'ntp_clock_sync',
  'dns_hosts_clean',
  'winsock_proxy_reset',
  'ipv6_stabilize',
  'tls_cert_repair',
  'browser_cache_quic',
  'extension_audit',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('diagnostic');
  const [symptom, setSymptom] = useState<SymptomType>('stuck_verifying');
  const [isScanning, setIsScanning] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [scanResult, setScanResult] = useState<LiveScanBundle | null>(null);
  const [selectedModules, setSelectedModules] = useState<RepairModuleId[]>(DEFAULT_MODULES);

  const handleRunScan = useCallback(async () => {
    setIsScanning(true);
    setActiveTab('diagnostic');
    setProgressText('در حال شروع اسکن...');
    try {
      const bundle = await runFullLiveDiagnostic((msg) => setProgressText(msg));
      setScanResult(bundle);
    } finally {
      setIsScanning(false);
      setProgressText('');
    }
  }, []);

  // Automatically run an initial live scan if ?autostart=1 is present or on first load
  useEffect(() => {
    void handleRunScan();
  }, [handleRunScan]);

  const handleTabChange = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const handleApplyToBuilder = (recommended: RepairModuleId[]) => {
    if (recommended.length > 0) {
      setSelectedModules(Array.from(new Set([...recommended, 'browser_cache_quic'])));
    }
    setActiveTab('builder');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectFixModuleFromCauses = (moduleId: RepairModuleId) => {
    if (!selectedModules.includes(moduleId)) {
      setSelectedModules([...selectedModules, moduleId]);
    }
    setActiveTab('builder');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onQuickScan={() => void handleRunScan()}
        isScanning={isScanning}
      />

      <main className="mx-auto max-w-6xl px-6 py-8 sm:py-10">
        {activeTab === 'diagnostic' && (
          <LiveDiagnosticView
            scanResult={scanResult}
            isScanning={isScanning}
            progressText={progressText}
            symptom={symptom}
            onSymptomChange={setSymptom}
            onRunScan={() => void handleRunScan()}
            onApplyToBuilder={handleApplyToBuilder}
          />
        )}

        {activeTab === 'builder' && (
          <WindowsAppBuilderView
            selectedModules={selectedModules}
            onChangeModules={setSelectedModules}
          />
        )}

        {activeTab === 'causes' && (
          <CausesExplorerView onSelectFixModule={handleSelectFixModuleFromCauses} />
        )}
      </main>

      <footer className="border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <span>فیکس‌یار کلادفلار · ابزار عیب‌یابی و تولید اسکریپت تعمیر ویندوز</span>
          <span>اسکن محلی بدون ارسال اطلاعات شخصی</span>
        </div>
      </footer>
    </div>
  );
}
