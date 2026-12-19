import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AnalyzeResponse, ResultsTab } from '../../types/analysis';
import { PriorityBadge } from '../../components/StatusBadge';

interface OverviewTabProps {
  analysis: AnalyzeResponse;
  onSelectTab: (tab: ResultsTab) => void;
}

export function OverviewTab({ analysis, onSelectTab }: OverviewTabProps) {
  const { rule_scan, meta } = analysis;
  const topHighQuestions = analysis.questions.filter((q) => q.priority === 'HIGH').slice(0, 4);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#EAECF2] bg-[#F6F7FB]/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#20243A]">Key Details Found</h3>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#159D91]" aria-hidden="true" />
            {meta.mode === 'llm+rules' ? 'AI + Rule Checks' : 'Standard Rule Checks'}
          </span>
        </div>
        {meta.prompt_injection_flagged && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#E99A42]/35 bg-[#FFF2E2] px-2.5 py-1 text-xs font-medium text-[#9A4D00]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Instruction-like text in the request was ignored safely.
          </p>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SignalList
            label="Unclear Words"
            items={rule_scan.vague_terms.map((v) => v.term)}
            empty="None"
            tone="warning"
          />
          <SignalList
            label="Features &amp; Integrations"
            items={[...rule_scan.explicit_features_detected, ...rule_scan.integrations_detected]}
            empty="None detected"
            tone="success"
          />
          <SignalList
            label="Dates, Numbers &amp; Tech"
            items={[
              ...rule_scan.dates_detected,
              ...rule_scan.numbers_detected,
              ...rule_scan.technologies_detected,
            ]}
            empty="None stated"
            tone="neutral"
          />
        </div>
      </div>

      <div className="min-w-0 rounded-2xl border border-[#EAECF2] bg-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#20243A]">
            Priority Questions ({topHighQuestions.length})
          </h3>
          <button
            type="button"
            onClick={() => onSelectTab('questions')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#8064D8] hover:underline"
          >
            View all ({analysis.questions.length})
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        {topHighQuestions.length === 0 ? (
          <p className="mt-3 text-sm text-[#475569]">No high-priority questions pending.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {topHighQuestions.map((q) => (
              <li
                key={q.id}
                className="rounded-xl border border-[#EAECF2] bg-[#F1EBFF]/40 p-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={q.priority} />
                  <span className="text-xs font-semibold text-[#475569]">{q.related_topic}</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#20243A]">{q.question}</p>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EAECF2] pt-3">
          <button
            type="button"
            onClick={() => onSelectTab('evidence')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7F6ED] px-3 py-1.5 text-xs font-semibold text-[#399B70] hover:bg-[#399B70] hover:text-white"
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Highlight Request
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('brief')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F59D4]"
          >
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            View Brief
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('deliverables')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F1EBFF] px-3 py-1.5 text-xs font-semibold text-[#8064D8] hover:bg-[#8064D8] hover:text-white"
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Deliverables
          </button>
        </div>
      </div>
    </div>
  );
}

function SignalList({
  label,
  items,
  empty,
  tone,
}: {
  label: string;
  items: string[];
  empty: string;
  tone: 'warning' | 'success' | 'neutral';
}) {
  const pillClass =
    tone === 'warning'
      ? 'border-[#E99A42]/30 bg-[#FFF2E2] text-[#9A4D00]'
      : tone === 'success'
        ? 'border-[#399B70]/25 bg-[#E7F6ED] text-[#399B70]'
        : 'border-[#4F6BED]/20 bg-[#EAF0FF] text-[#4F6BED]';

  return (
    <div className="rounded-xl border border-[#EAECF2] bg-white p-3">
      <p className="text-xs font-semibold text-[#20243A]">{label}</p>
      {items.length === 0 ? (
        <p className="mt-1.5 text-xs text-[#475569]">{empty}</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${pillClass}`}
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
