import { Download, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { HealthResponse, ProjectTypeHint, SavedProjectRecord } from '../../types/analysis';

interface SettingsViewProps {
  dayRateUsd: number;
  onChangeDayRateUsd: (rate: number) => void;
  defaultProjectTypeHint: ProjectTypeHint;
  onChangeDefaultProjectTypeHint: (hint: ProjectTypeHint) => void;
  health: HealthResponse | null;
  savedProjects: SavedProjectRecord[];
  onClearSavedProjects: () => void;
}

export function SettingsView({
  dayRateUsd,
  onChangeDayRateUsd,
  defaultProjectTypeHint,
  onChangeDefaultProjectTypeHint,
  health,
  savedProjects,
  onClearSavedProjects,
}: SettingsViewProps) {
  const handleExportAll = () => {
    const blob = new Blob([JSON.stringify(savedProjects, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-saved-projects.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <section className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF0FF] text-[#4F6BED]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#20243A]">
                Workspace Defaults
              </h2>
              <p className="text-xs text-[#73798C]">
                Configure default parameters for scope estimates and initial scans.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3.5">
              <span className="block text-xs font-semibold text-[#20243A]">
                Indicative Developer Day Rate ($ USD)
              </span>
              <input
                type="number"
                min={50}
                max={2500}
                step={25}
                value={dayRateUsd}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val) && val >= 50 && val <= 2500) {
                    onChangeDayRateUsd(val);
                  }
                }}
                className="mt-2 w-full rounded-lg border border-[#EAECF2] bg-white px-3 py-2 text-sm font-semibold text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
              />
              <span className="mt-1.5 block text-[11px] text-[#73798C]">
                Applied cleanly to indicative scope planning ranges.
              </span>
            </label>

            <label className="block rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3.5">
              <span className="block text-xs font-semibold text-[#20243A]">
                Default Project Type Detection
              </span>
              <select
                value={defaultProjectTypeHint}
                onChange={(e) => onChangeDefaultProjectTypeHint(e.target.value as ProjectTypeHint)}
                className="mt-2 w-full rounded-lg border border-[#EAECF2] bg-white px-3 py-2 text-sm font-medium text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
              >
                <option value="auto">Auto-detect from request</option>
                <option value="website">Website</option>
                <option value="ecommerce">E-Commerce</option>
                <option value="mobile_app">Mobile Application</option>
                <option value="general_software">General Software</option>
              </select>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[#FCEBF3] bg-[#FCEBF3]/45 p-5 shadow-card">
          <h2 className="font-display text-base font-bold text-[#20243A]">
            Browser Storage &amp; Privacy
          </h2>
          <p className="mt-1 text-xs text-[#73798C]">
            Currently storing <strong className="text-[#20243A]">{savedProjects.length}</strong> saved project snapshot(s) locally in your browser. Zero client data is persisted on servers.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportAll}
              disabled={savedProjects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3F59D4] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Saved Projects (.json)
            </button>

            <button
              type="button"
              onClick={onClearSavedProjects}
              disabled={savedProjects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#C24D81] ring-1 ring-[#D96B9B]/35 hover:bg-[#FCEBF3] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Local Projects
            </button>
          </div>
        </section>
      </div>

      <div className="space-y-5 lg:col-span-5">
        <section className="rounded-2xl border border-[#159D91]/20 bg-white p-5 shadow-card">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E4F7F3] text-[#159D91]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-[#20243A]">
              Verification Engine Status
            </h2>
          </div>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between rounded-xl bg-[#F6F7FB] px-3 py-2.5">
              <dt className="text-[#73798C]">API Status</dt>
              <dd className="font-semibold text-[#399B70]">
                {health?.status === 'ok' ? 'Connected (Stateless)' : 'Offline / Checking'}
              </dd>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F6F7FB] px-3 py-2.5">
              <dt className="text-[#73798C]">AI Extraction Provider</dt>
              <dd className="font-mono font-semibold text-[#20243A]">
                {health?.ai_configured ? health.ai_provider : 'none (Rule-Only Fallback)'}
              </dd>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F6F7FB] px-3 py-2.5">
              <dt className="text-[#73798C]">Schema Version</dt>
              <dd className="font-mono font-semibold text-[#4F6BED]">{health?.schema_version || '1.0'}</dd>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F6F7FB] px-3 py-2.5">
              <dt className="text-[#73798C]">Vague Term Dictionary</dt>
              <dd className="font-mono font-semibold text-[#20243A]">{health?.vague_dict_version || '1.0.0'}</dd>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F6F7FB] px-3 py-2.5">
              <dt className="text-[#73798C]">Checklist Version</dt>
              <dd className="font-mono font-semibold text-[#20243A]">{health?.checklist_version || '1.0.0'}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-[#4F6BED]/20 bg-[#EAF0FF]/65 p-5">
          <h3 className="font-display text-sm font-bold text-[#4F6BED]">
            Core Engineering Principle
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#20243A]">
            <strong>AI Proposes. Code Verifies. Humans Decide.</strong>{' '}
            Every requirement status, character offset, and recommendation follows strict deterministic checks.
          </p>
        </section>
      </div>
    </div>
  );
}
