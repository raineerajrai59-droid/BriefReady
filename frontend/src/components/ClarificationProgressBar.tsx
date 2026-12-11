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
    <div className="min-w-0 rounded-2xl border border-[#4F6BED]/20 bg-gradient-to-r from-[#EAF0FF]/65 via-white to-[#E4F7F3]/60 p-4 shadow-card sm:p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <CircularProgressRing
            percent={stats.percentComplete}
            size={62}
            strokeWidth={6}
            label="Done"
            color="#4F6BED"
          />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 shrink-0 text-[#4F6BED]" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-[#20243A]">
                  Requirements Clarification: {stats.completedCount}/{stats.completionTotal} Completed
                </span>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-semibold text-[#4F6BED] shadow-sm">
                {stats.percentComplete}% ready
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Requirements clarification progress"
              aria-valuemin={0}
              aria-valuemax={stats.completionTotal}
              aria-valuenow={stats.completedCount}
              className="h-2 w-full overflow-hidden rounded-full bg-white ring-1 ring-[#EAECF2]"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#4F6BED] to-[#8064D8] transition-all duration-300"
                style={{ width: `${stats.percentComplete}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#73798C]">
              <span>
                Total: <strong className="text-[#20243A]">{stats.totalRequirements}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#399B70]" aria-hidden="true" />
                Confirmed: <strong className="text-[#399B70]">{stats.confirmedRequirements}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#4F6BED]" aria-hidden="true" />
                Answered: <strong className="text-[#4F6BED]">{stats.answeredQuestions}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="h-3.5 w-3.5 text-[#E99A42]" aria-hidden="true" />
                Remaining: <strong className="text-[#C87922]">{stats.remainingQuestions}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {showResolveButton && stats.remainingQuestions > 0 && (
            <button
              type="button"
              onClick={onResolveClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#8064D8]/30 bg-[#F1EBFF] px-3.5 py-2 text-xs font-semibold text-[#8064D8] transition hover:bg-[#8064D8] hover:text-white"
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Answer Questions ({stats.remainingQuestions})
            </button>
          )}

          <button
            type="button"
            onClick={onGenerateBriefClick}
            disabled={generatingBrief}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] disabled:opacity-60"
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
