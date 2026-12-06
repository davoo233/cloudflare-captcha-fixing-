export type AppTab = 'diagnostic' | 'builder' | 'causes';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onQuickScan: () => void;
  isScanning: boolean;
}

export function Header({ activeTab, onTabChange, onQuickScan, isScanning }: HeaderProps) {
  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'diagnostic', label: 'Live Diagnostics' },
    { id: 'builder', label: 'Windows App Builder' },
    { id: 'causes', label: 'Causes & Guides' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={() => onTabChange('diagnostic')}
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F38020]"
        >
          Cloudflare Turnstile Doctor
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`py-1 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-[#F38020] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onQuickScan}
            disabled={isScanning}
            className="rounded-lg bg-[#F38020] px-4 py-2 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-[#ff943b] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F38020]"
          >
            {isScanning ? 'Scanning...' : 'Quick Browser Scan'}
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around border-t border-white/[0.06] px-4 py-2 text-xs font-medium"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`px-2 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? 'text-[#F38020] font-semibold' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
