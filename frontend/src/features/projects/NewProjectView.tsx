import { AlertCircle, Loader2, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { HealthResponse, ProjectTypeHint } from '../../types/analysis';
import { DEMO_EXAMPLES } from '../../utils/examples';

export const EXTRA_SCENARIOS: Array<{
  id: string;
  label: string;
  projectTypeHint: ProjectTypeHint;
  text: string;
}> = [
  {
    id: 'fashion',
    label: 'Fashion Store',
    projectTypeHint: 'ecommerce',
    text: 'I want to create an online shopping application for clothes.',
  },
  {
    id: 'food_delivery',
    label: 'Food Delivery',
    projectTypeHint: 'mobile_app',
    text: 'I want a food delivery application.',
  },
  {
    id: 'online_learning',
    label: 'Learning Platform',
    projectTypeHint: 'website',
    text: 'Build an online learning platform with video lectures and live classes.',
  },
  {
    id: 'portfolio',
    label: 'Portfolio Site',
    projectTypeHint: 'website',
    text: 'Build a portfolio website to showcase my projects with testimonials and resume download.',
  },
  {
    id: 'hospital',
    label: 'Hospital System',
    projectTypeHint: 'general_software',
    text: 'Create a hospital management system with patient registration, doctor appointments, and billing.',
  },
  {
    id: 'social',
    label: 'Social Media App',
    projectTypeHint: 'mobile_app',
    text: 'Build a social media application with user profiles, posts, stories, and direct messaging.',
  },
];

interface NewProjectViewProps {
  projectName: string;
  onChangeProjectName: (name: string) => void;
  requestText: string;
  onChangeRequestText: (text: string) => void;
  projectTypeHint: ProjectTypeHint;
  onChangeProjectTypeHint: (hint: ProjectTypeHint) => void;
  maxChars: number;
  loading: boolean;
  error: string | null;
  health: HealthResponse | null;
  onAnalyse: () => void;
}

export function NewProjectView({
  projectName,
  onChangeProjectName,
  requestText,
  onChangeRequestText,
  projectTypeHint,
  onChangeProjectTypeHint,
  maxChars,
  loading,
  error,
  health,
  onAnalyse,
}: NewProjectViewProps) {
  const charCount = requestText.length;
  const isOverLimit = charCount > maxChars;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card sm:p-6">
        <div className="rounded-xl border border-[#4F6BED]/15 bg-gradient-to-r from-[#EAF0FF] via-[#F1EBFF]/70 to-[#E4F7F3]/70 p-4">
          <h2 className="font-display text-lg font-bold text-[#20243A]">
            Start a New Requirement Discovery Project
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
            Paste what your client sent you — even a single sentence. BriefReady verifies facts, flags ambiguous words, and helps you pick the right product features interactively.
          </p>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="block text-xs font-semibold text-[#20243A]">
                Project Name <span className="font-normal text-[#73798C]">(Optional)</span>
              </span>
              <input
                type="text"
                value={projectName}
                onChange={(e) => onChangeProjectName(e.target.value)}
                placeholder="e.g., Bistro Online Ordering Portal"
                maxLength={120}
                className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3.5 py-2.5 text-sm text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-[#20243A]">Project Type</span>
              <select
                aria-label="Project Type"
                value={projectTypeHint}
                onChange={(e) => onChangeProjectTypeHint(e.target.value as ProjectTypeHint)}
                className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3.5 py-2.5 text-sm font-medium text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
              >
                <option value="auto">Auto-detect from request</option>
                <option value="website">Website</option>
                <option value="ecommerce">E-Commerce</option>
                <option value="mobile_app">Mobile Application</option>
                <option value="general_software">General Software</option>
              </select>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="new-project-request-input"
                className="text-xs font-semibold text-[#20243A]"
              >
                Client Request Message
              </label>
              <span
                className={`font-mono text-[11px] font-medium ${
                  isOverLimit
                    ? 'font-semibold text-[#D9534F]'
                    : charCount > maxChars * 0.9
                      ? 'text-[#E99A42]'
                      : 'text-[#73798C]'
                }`}
              >
                {charCount.toLocaleString()} / {maxChars.toLocaleString()} chars
              </span>
            </div>
            <textarea
              id="new-project-request-input"
              rows={6}
              value={requestText}
              onChange={(e) => onChangeRequestText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  onAnalyse();
                }
              }}
              placeholder="Paste an email, WhatsApp note, or chat message (e.g., 'I want to create an online shopping application for clothes.')"
              className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3.5 text-sm leading-relaxed text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Sample Request Quick-Fillers */}
          <div className="space-y-2 rounded-xl border border-[#8064D8]/20 bg-[#F1EBFF]/55 p-4">
            <p className="text-xs font-semibold text-[#8064D8]">
              Try a sample client request:
            </p>
            <div className="flex flex-wrap gap-2">
              {DEMO_EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onChangeRequestText(ex.text);
                    onChangeProjectTypeHint(ex.projectTypeHint);
                  }}
                  className="rounded-full border border-[#4F6BED]/20 bg-white px-3 py-1 text-xs font-semibold text-[#4F6BED] shadow-sm transition hover:bg-[#EAF0FF]"
                >
                  {ex.label}
                </button>
              ))}
              {EXTRA_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    onChangeRequestText(sc.text);
                    onChangeProjectTypeHint(sc.projectTypeHint);
                  }}
                  className="rounded-full border border-[#8064D8]/20 bg-white/90 px-3 py-1 text-xs font-medium text-[#20243A] transition hover:border-[#8064D8] hover:text-[#8064D8]"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] p-3 text-xs text-[#C24D81]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={onAnalyse}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-[#C24D81] shadow-sm hover:bg-[#F6F7FB]"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 border-t border-[#EAECF2] pt-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs text-[#73798C]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E7F6ED] text-[#399B70]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>
                {health?.ai_configured
                  ? `Requests processed statelessly via ${health.ai_provider} + deterministic verification.`
                  : 'Running statelessly in local deterministic rule-only mode.'}
              </span>
            </div>

            <button
              type="button"
              onClick={onAnalyse}
              disabled={loading || isOverLimit}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4F6BED] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Analysing Request...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Analyse Request
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
