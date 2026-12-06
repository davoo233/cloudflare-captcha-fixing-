import { useState } from 'react';
import { Check, Copy, Wrench } from 'lucide-react';
import { CLOUDFLARE_CAUSES, type CauseDomain } from '../data/causesKnowledgeBase';
import type { RepairModuleId } from '../utils/diagnostics';

interface CausesExplorerViewProps {
  onSelectFixModule: (moduleId: RepairModuleId) => void;
}

const DOMAIN_FILTERS: Array<{ id: CauseDomain; label: string }> = [
  { id: 'all', label: 'All Causes' },
  { id: 'network', label: 'Network, VPN & DNS' },
  { id: 'browser', label: 'Browsers & Extensions' },
  { id: 'windows', label: 'Clock & Windows OS' },
  { id: 'security', label: 'Antivirus & TLS' },
];

export function CausesExplorerView({ onSelectFixModule }: CausesExplorerViewProps) {
  const [filter, setFilter] = useState<CauseDomain>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredCauses = CLOUDFLARE_CAUSES.filter((item) => {
    const matchesDomain = filter === 'all' || item.domain === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.symptomMatch.toLowerCase().includes(q) ||
      item.whyItHappens.toLowerCase().includes(q) ||
      item.manualCommand.toLowerCase().includes(q);
    return matchesDomain && matchesSearch;
  });

  const handleCopyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-white/[0.08] bg-[#131A26] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-white [text-wrap:balance]">
            Cloudflare Turnstile Failure Causes &amp; Targeted Fixes
          </h1>
          <p className="max-w-3xl text-sm leading-7 text-slate-300">
            Unlike legacy image puzzles, Cloudflare Turnstile validates network routing, TLS
            fingerprints, system clock accuracy, and browser integrity. Browse the root causes below
            or add their corresponding repair module directly to your Windows utility build.
          </p>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.06] bg-[#0B0F17] p-1">
            {DOMAIN_FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'bg-[#1E293B] text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="cause-search" className="sr-only">
              Search failure causes
            </label>
            <input
              id="cause-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search (e.g., QUIC, clock, VPN, antivirus)..."
              className="w-full rounded-lg border border-white/10 bg-[#0B0F17] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#F38020] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {filteredCauses.length === 0 ? (
        <section className="rounded-xl border border-white/[0.08] bg-[#131A26] p-8 text-center space-y-3">
          <p className="text-sm font-medium text-white">No causes matched your search.</p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSearch('');
            }}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-200 hover:text-white cursor-pointer"
          >
            Show all causes
          </button>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#131A26] divide-y divide-white/[0.06]">
          {filteredCauses.map((cause, idx) => (
            <article key={cause.id} className="p-6 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                    <span aria-hidden="true"> · </span>
                    <span>Symptom: {cause.symptomMatch}</span>
                  </div>
                  <h2 className="text-base font-semibold text-white">{cause.title}</h2>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectFixModule(cause.autoFixModule)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#F38020]/40 bg-[#F38020]/10 px-3 py-1.5 text-xs font-medium text-[#F38020] hover:bg-[#F38020]/20 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add to Windows App</span>
                </button>
              </div>

              <p className="text-sm leading-7 text-slate-300">{cause.whyItHappens}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0B0F17] px-4 py-2.5">
                <code className="font-mono text-xs text-slate-200 break-all">
                  {cause.manualCommand}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyCommand(cause.id, cause.manualCommand)}
                  aria-label={`Copy command for ${cause.title}`}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === cause.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
