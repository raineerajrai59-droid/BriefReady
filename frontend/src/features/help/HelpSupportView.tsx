import { BookOpen, CheckCircle2, HelpCircle, Keyboard, ShieldCheck } from 'lucide-react';
import { AppPage, HealthResponse } from '../../types/analysis';

interface HelpSupportViewProps {
  health: HealthResponse | null;
  onNavigate: (page: AppPage) => void;
}

export function HelpSupportView({ health, onNavigate }: HelpSupportViewProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#181826]">
              BriefReady Help &amp; Support
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Quick guide to requirement statuses, shortcuts, and how your data is handled.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('new_project')}
            className="rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
          >
            Start Analysis
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-bold text-[#181826]">
            <BookOpen className="h-4 w-4 text-[#6D4AFF]" aria-hidden="true" />
            Requirement Statuses
          </div>
          <ul className="mt-4 space-y-3 text-xs text-[#475569]">
            <li className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
              <strong className="text-emerald-700">Confirmed:</strong> Clearly stated by the client with a matching quote in the request.
            </li>
            <li className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
              <strong className="text-amber-800">Unclear:</strong> Mentioned vaguely (e.g., &ldquo;modern&rdquo;, &ldquo;quickly&rdquo;, &ldquo;simple&rdquo;) and needs details.
            </li>
            <li className="rounded-lg border border-rose-200 bg-rose-50/50 p-3">
              <strong className="text-rose-700">Missing:</strong> Important for this project type, but not mentioned by the client yet.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-bold text-[#181826]">
            <Keyboard className="h-4 w-4 text-[#6D4AFF]" aria-hidden="true" />
            Keyboard &amp; Graph Shortcuts
          </div>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-[#F8F8FB] px-3 py-2">
              <dt className="font-medium text-[#475569]">Analyse Request</dt>
              <dd className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 font-mono text-[11px]">Ctrl / ⌘ + Enter</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8F8FB] px-3 py-2">
              <dt className="font-medium text-[#475569]">Move Graph</dt>
              <dd className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 font-mono text-[11px]">Drag Background</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8F8FB] px-3 py-2">
              <dt className="font-medium text-[#475569]">Move Card</dt>
              <dd className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 font-mono text-[11px]">Drag Node</dd>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-[#F8F8FB] px-3 py-2">
              <dt className="font-medium text-[#475569]">Zoom Graph</dt>
              <dd className="rounded border border-[#E5E7EB] bg-white px-2 py-0.5 font-mono text-[11px]">+/- or Ctrl + Scroll</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-bold text-[#181826]">
            <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Privacy
          </div>
          <ul className="mt-3 space-y-2 text-xs text-[#475569]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Requests are analysed without saving ad-hoc client messages to external logs.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              Guest projects stay in this browser and can be moved to an account anytime.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 text-sm font-bold text-[#181826]">
            <HelpCircle className="h-4 w-4 text-[#6D4AFF]" aria-hidden="true" />
            System Status
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <p className="text-[#475569]">
              Service:{' '}
              <strong className={health?.status === 'ok' ? 'text-emerald-700' : 'text-amber-700'}>
                {health?.status === 'ok' ? 'Connected' : 'Checking / Offline'}
              </strong>
            </p>
            <p className="text-[#475569]">
              Analysis Mode:{' '}
              <strong className="text-[#181826]">
                {health?.ai_configured ? `AI (${health.ai_provider}) + Rule Checks` : 'Built-in Rule Checks'}
              </strong>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
