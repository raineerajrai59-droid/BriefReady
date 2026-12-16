import { CheckCircle2, FileCheck2, HelpCircle, ListChecks, Loader2 } from 'lucide-react';
import { ClarificationStats } from '../utils/briefSync';
import { CircularProgressRing } from './CircularProgressRing';

interface ClarificationProgressBarProps {
  stats: ClarificationStats;
  onResolveClick: () => void;
  onGenerateBriefClick: () => void;
  generatingBrief: boolean;
  showResolveButton: boolean;
}

export function ClarificationProgressBar({
  stats,
  onResolveClick,
  onGenerateBriefClick,
  generatingBrief,
  showResolveButton,
}: ClarificationProgressBarProps) {
  return (
    <div className="min-w-0 rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <CircularProgressRing
            percent={stats.percentComplete}
            size={62}
            strokeWidth={6}
            label="Done"
            color="#6D4AFF"
          />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 shrink-0 text-[#6D4AFF]" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-[#181826]">
                  Requirements Clarification: {stats.completedCount}/{stats.completionTotal} Completed
                </span>
              </div>
              <span className="rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#4E31D4]">
                {stats.percentComplete}% ready
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Requirements clarification progress"
              aria-valuemin={0}
              aria-valuemax={stats.completionTotal}
              aria-valuenow={stats.completedCount}
              className="h-2 w-full overflow-hidden rounded-full bg-[#F8F8FB] ring-1 ring-[#E5E7EB]"
            >
              <div
                className="h-full rounded-full bg-[#6D4AFF] transition-all duration-300"
                style={{ width: `${stats.percentComplete}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
              <span>
                Total: <strong className="text-[#181826]">{stats.totalRequirements}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Confirmed: <strong className="text-emerald-700">{stats.confirmedRequirements}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
                Answered: <strong className="text-[#6D4AFF]">{stats.answeredQuestions}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                Remaining: <strong className="text-amber-700">{stats.remainingQuestions}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {showResolveButton && stats.remainingQuestions > 0 && (
            <button
              type="button"
              onClick={onResolveClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F3F0FF] px-3.5 py-2 text-xs font-semibold text-[#4E31D4] transition hover:bg-[#6D4AFF] hover:text-white"
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Answer Questions ({stats.remainingQuestions})
            </button>
          )}

          <button
            type="button"
            onClick={onGenerateBriefClick}
            disabled={generatingBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5B39E6] disabled:opacity-60"
          >
            {generatingBrief ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Generating Brief...
              </>
            ) : (
              <>
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                Generate Final Project Brief
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
