import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { ReadinessInsights } from '../../types/analysis';

interface ReadinessInsightsCardProps {
  insights: ReadinessInsights;
  onJumpToQuestions?: () => void;
  onJumpToFeatures?: () => void;
}

export function ReadinessInsightsCard({
  insights,
  onJumpToQuestions,
  onJumpToFeatures,
}: ReadinessInsightsCardProps) {
  const scoreTone =
    insights.overallScore >= 75
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : insights.overallScore >= 45
        ? 'text-[#4E31D4] bg-[#F3F0FF] border-[#DDD6FE]'
        : 'text-amber-800 bg-amber-50 border-amber-200';

  return (
    <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4">
        <h3 className="font-display text-base font-bold text-[#181826]">
          Project Readiness
        </h3>

        <span className={`rounded-lg border px-3 py-1 font-display text-sm font-bold ${scoreTone}`}>
          {insights.overallScore}% Ready
        </span>
      </div>

      {/* Score Factors */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#475569]">Questions Answered</span>
            <span className="font-mono font-bold text-[#181826]">{insights.clarificationRatio}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-[#6D4AFF]"
              style={{ width: `${insights.clarificationRatio}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#475569]">
            {insights.unresolvedQuestionsCount} open question(s)
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#475569]">Feature Coverage</span>
            <span className="font-mono font-bold text-[#181826]">{insights.architecturePercent}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-emerald-600"
              style={{ width: `${insights.architecturePercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#475569]">
            Based on recommended features
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[#475569]">Priority Items</span>
            <span className="font-mono font-bold text-[#181826]">{insights.dependencyHealthPercent}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-amber-500"
              style={{ width: `${insights.dependencyHealthPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#475569]">
            {insights.highPriorityOpenCount} important decision(s) open
          </p>
        </div>
      </div>

      {/* Risks & Missing Links */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB]/70 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#181826]">
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              Project Risks ({insights.scopeRisks.length})
            </span>
            {onJumpToQuestions && insights.unresolvedQuestionsCount > 0 && (
              <button
                type="button"
                onClick={onJumpToQuestions}
                className="font-semibold text-[#6D4AFF] hover:underline"
              >
                Answer Questions →
              </button>
            )}
          </div>
          {insights.scopeRisks.length === 0 ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              No major project risks flagged.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-[#475569]">
              {insights.scopeRisks.map((risk) => (
                <li key={risk} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{risk}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB]/70 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#181826]">
              <AlertTriangle className="h-4 w-4 text-[#6D4AFF]" aria-hidden="true" />
              Missing Feature Links ({insights.dependencyWarnings.length})
            </span>
            {onJumpToFeatures && (
              <button
                type="button"
                onClick={onJumpToFeatures}
                className="font-semibold text-[#6D4AFF] hover:underline"
              >
                Feature Library →
              </button>
            )}
          </div>
          {insights.dependencyWarnings.length === 0 ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              All required feature links are covered.
            </p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-[#475569]">
              {insights.dependencyWarnings.slice(0, 5).map((warn) => (
                <li key={warn} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#6D4AFF]" />
                  <span>{warn}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Explicit Estimate Disclaimer */}
      <p className="mt-3.5 flex items-start gap-1.5 text-[11px] text-[#475569]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
        <span>{insights.disclaimer}</span>
      </p>
    </section>
  );
}
