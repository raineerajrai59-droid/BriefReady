import { useState } from 'react';
import { Download, KeyRound, ShieldCheck, SlidersHorizontal, Trash2 } from 'lucide-react';
import { HealthResponse, ProjectTypeHint, SavedProjectRecord, UserProfile } from '../../types/analysis';

interface SettingsViewProps {
  dayRateUsd: number;
  onChangeDayRateUsd: (rate: number) => void;
  defaultProjectTypeHint: ProjectTypeHint;
  onChangeDefaultProjectTypeHint: (hint: ProjectTypeHint) => void;
  health: HealthResponse | null;
  savedProjects: SavedProjectRecord[];
  onClearSavedProjects: () => void;
  isAuthenticated?: boolean;
  user?: UserProfile | null;
  onUpdatePassword?: (params: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }) => Promise<void>;
  onOpenAuth?: () => void;
}

export function SettingsView({
  dayRateUsd,
  onChangeDayRateUsd,
  defaultProjectTypeHint,
  onChangeDefaultProjectTypeHint,
  health,
  savedProjects,
  onClearSavedProjects,
  isAuthenticated = false,
  user = null,
  onUpdatePassword,
  onOpenAuth,
}: SettingsViewProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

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

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePassword) return;
    setPwErr(null);
    setPwMsg(null);
    setPwSaving(true);
    try {
      await onUpdatePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMsg('Password updated cleanly.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#181826]">
                Workspace Defaults
              </h2>
              <p className="text-xs text-[#475569]">
                Configure default parameters for scope estimates and initial scans.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block rounded-xl border border-[#E5E7EB] bg-[#F8F8FB] p-3.5">
              <span className="block text-xs font-semibold text-[#181826]">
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
                className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm font-semibold text-[#181826] focus:border-[#6D4AFF] focus:outline-none"
              />
              <span className="mt-1.5 block text-[11px] text-[#475569]">
                Applied cleanly to indicative scope planning ranges.
              </span>
            </label>

            <label className="block rounded-xl border border-[#E5E7EB] bg-[#F8F8FB] p-3.5">
              <span className="block text-xs font-semibold text-[#181826]">
                Default Project Type Detection
              </span>
              <select
                value={defaultProjectTypeHint}
                onChange={(e) => onChangeDefaultProjectTypeHint(e.target.value as ProjectTypeHint)}
                className="mt-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm font-medium text-[#181826] focus:border-[#6D4AFF] focus:outline-none"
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

        {/* Account & Security Section */}
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#181826]">
                Account &amp; Authentication
              </h2>
              <p className="text-xs text-[#475569]">
                {isAuthenticated && user
                  ? `Signed in as ${user.full_name} (${user.email})`
                  : 'Currently operating in Guest mode using local browser storage.'}
              </p>
            </div>
          </div>

          {isAuthenticated ? (
            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3 border-t border-[#E5E7EB] pt-4">
              <p className="text-xs font-semibold text-[#181826]">Change Account Password</p>
              {pwErr && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {pwErr}
                </p>
              )}
              {pwMsg && (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  {pwMsg}
                </p>
              )}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  aria-label="Current password"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs text-[#181826]"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ chars)"
                  aria-label="New password"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs text-[#181826]"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  aria-label="Confirm new password"
                  className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs text-[#181826]"
                />
              </div>
              <button
                type="submit"
                disabled={pwSaving}
                className="rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6] disabled:opacity-50"
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          ) : (
            onOpenAuth && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/55 p-3.5 text-xs">
                <span className="text-[#475569]">
                  Create a free optional account to unlock cloud workspaces and project version history.
                </span>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="shrink-0 rounded-lg bg-[#6D4AFF] px-3 py-1.5 font-semibold text-white hover:bg-[#5B39E6]"
                >
                  Sign In / Register
                </button>
              </div>
            )
          )}
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <h2 className="font-display text-base font-bold text-[#181826]">
            Data Export &amp; Local Storage
          </h2>
          <p className="mt-1 text-xs text-[#475569]">
            Managing <strong className="text-[#181826]">{savedProjects.length}</strong> saved project snapshot(s) in current workspace.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportAll}
              disabled={savedProjects.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5B39E6] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Projects (.json)
            </button>

            {!isAuthenticated && (
              <button
                type="button"
                onClick={onClearSavedProjects}
                disabled={savedProjects.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Local Guest Projects
              </button>
            )}
          </div>
        </section>
      </div>

      <div className="space-y-5 lg:col-span-5">
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-[#181826]">
              Verification Engine Status
            </h2>
          </div>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between rounded-lg bg-[#F8F8FB] px-3 py-2.5">
              <dt className="text-[#475569]">API Status</dt>
              <dd className="font-semibold text-emerald-700">
                {health?.status === 'ok' ? 'Connected (Stateless)' : 'Offline / Checking'}
              </dd>
            </div>
            <div className="flex justify-between rounded-lg bg-[#F8F8FB] px-3 py-2.5">
              <dt className="text-[#475569]">AI Extraction Provider</dt>
              <dd className="font-mono font-semibold text-[#181826]">
                {health?.ai_configured ? health.ai_provider : 'none (Rule-Only Fallback)'}
              </dd>
            </div>
            <div className="flex justify-between rounded-lg bg-[#F8F8FB] px-3 py-2.5">
              <dt className="text-[#475569]">Schema Version</dt>
              <dd className="font-mono font-semibold text-[#6D4AFF]">{health?.schema_version || '1.0'}</dd>
            </div>
            <div className="flex justify-between rounded-lg bg-[#F8F8FB] px-3 py-2.5">
              <dt className="text-[#475569]">Vague Term Dictionary</dt>
              <dd className="font-mono font-semibold text-[#181826]">{health?.vague_dict_version || '1.0.0'}</dd>
            </div>
            <div className="flex justify-between rounded-lg bg-[#F8F8FB] px-3 py-2.5">
              <dt className="text-[#475569]">Checklist Version</dt>
              <dd className="font-mono font-semibold text-[#181826]">{health?.checklist_version || '1.0.0'}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/55 p-5">
          <h3 className="font-display text-sm font-bold text-[#6D4AFF]">
            Deterministic Verification Standard
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
            Every confirmed status, character offset, missing decision checklist, and dependency relationship is verified deterministically by backend rules before reaching your project brief.
          </p>
        </section>
      </div>
    </div>
  );
}
