import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AnalyzeResponse, ResultsTab } from '../../types/analysis';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';

interface OverviewTabProps {
  analysis: AnalyzeResponse;
  onSelectTab: (tab: ResultsTab) => void;
  onInspectFinding: (findingId: string) => void;
}

export function OverviewTab({ analysis, onSelectTab, onInspectFinding }: OverviewTabProps) {
  const { counts, project_type_confidence, project_type_reason, rule_scan, meta, brief } = analysis;
  const topHighQuestions = analysis.questions.filter((q) => q.priority === 'HIGH').slice(0, 4);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-[#4F6BED]/20 bg-[#EAF0FF]/55 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4F6BED]">
            Detected Project Type
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-[#20243A]">{brief.project_type_label}</h3>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#4F6BED] shadow-sm">
              {project_type_confidence} confidence
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#73798C]">{project_type_reason}</p>
        </div>

        <div className="min-w-0 rounded-2xl border border-[#159D91]/20 bg-[#E4F7F3]/60 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#159D91]">
            Verification Integrity
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#159D91]" aria-hidden="true" />
            <span className="text-sm font-semibold text-[#20243A]">
              {meta.mode === 'llm+rules'
                ? 'AI Extraction + Deterministic Verification'
                : 'Rule-only analysis — AI extraction unavailable.'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#73798C]">
            Vague Dictionary v{meta.vague_dict_version} · Checklist v{meta.checklist_version} ·{' '}
            {meta.rejected_candidates_count} unsupported candidate(s) rejected ·{' '}
            {meta.processing_ms} ms
          </p>
          {meta.prompt_injection_flagged && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#E99A42]/35 bg-[#FFF2E2] px-2.5 py-1 text-xs font-medium text-[#C87922]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Instruction-like text inside client message was isolated as passive data.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#EAECF2] bg-[#F6F7FB]/70 p-4">
        <h3 className="font-display text-sm font-bold text-[#20243A]">Deterministic Rule-Scan Signals</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SignalList
            label="Vague Expressions"
            items={rule_scan.vague_terms.map((v) => v.term)}
            empty="None detected"
            tone="warning"
          />
          <SignalList
            label="Explicit Features & Integrations"
            items={[...rule_scan.explicit_features_detected, ...rule_scan.integrations_detected]}
            empty="None detected by rules"
            tone="success"
          />
          <SignalList
            label="Dates, Numbers & Tech"
            items={[
              ...rule_scan.dates_detected,
              ...rule_scan.numbers_detected,
              ...rule_scan.technologies_detected,
            ]}
            empty="None explicitly stated"
            tone="neutral"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-[#EAECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#20243A]">
              Classification Snapshot ({counts.total_findings})
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('requirements')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F6BED] hover:underline"
            >
              Manage all
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {analysis.findings.slice(0, 6).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onInspectFinding(f.id)}
                className="flex w-full items-start justify-between gap-3 rounded-xl border border-[#EAECF2] bg-[#F6F7FB]/65 p-2.5 text-left transition hover:border-[#4F6BED] hover:bg-[#EAF0FF]/45"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={f.status} />
                    <span className="truncate text-sm font-semibold text-[#20243A]">{f.title}</span>
                  </div>
                  <p className="mt-1 truncate font-mono text-xs text-[#73798C]">
                    {f.source_phrase}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-[#4F6BED]">Inspect</span>
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-[#EAECF2] bg-white p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#20243A]">
              Top High-Priority Questions ({topHighQuestions.length})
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
            <p className="mt-3 text-sm text-[#73798C]">No high-priority questions pending.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {topHighQuestions.map((q) => (
                <li
                  key={q.id}
                  className="rounded-xl border border-[#EAECF2] bg-[#F1EBFF]/40 p-3 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={q.priority} />
                    <span className="text-xs font-semibold text-[#73798C]">{q.related_topic}</span>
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
              Open Evidence Highlighter
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('brief')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F59D4]"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Review Project Brief
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('deliverables')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F1EBFF] px-3 py-1.5 text-xs font-semibold text-[#8064D8] hover:bg-[#8064D8] hover:text-white"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Deliverables Checklist
            </button>
          </div>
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
      ? 'border-[#E99A42]/30 bg-[#FFF2E2] text-[#C87922]'
      : tone === 'success'
        ? 'border-[#399B70]/25 bg-[#E7F6ED] text-[#399B70]'
        : 'border-[#4F6BED]/20 bg-[#EAF0FF] text-[#4F6BED]';

  return (
    <div className="rounded-xl border border-[#EAECF2] bg-white p-3">
      <p className="text-xs font-semibold text-[#20243A]">{label}</p>
      {items.length === 0 ? (
        <p className="mt-1.5 text-xs text-[#73798C]">{empty}</p>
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
