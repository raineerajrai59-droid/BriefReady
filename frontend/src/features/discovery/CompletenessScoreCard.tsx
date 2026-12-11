import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CompletenessScore } from '../../types/analysis';
import { CircularProgressRing } from '../../components/CircularProgressRing';

interface CompletenessScoreCardProps {
  completeness: CompletenessScore;
  compact?: boolean;
}

const DOMAIN_ACCENTS: Record<
  string,
  { card: string; bar: string; pill: string; ring: string }
> = {
  core_features: {
    card: 'bg-[#EAF0FF]/65 border-[#4F6BED]/20',
    bar: 'bg-[#4F6BED]',
    pill: 'bg-white text-[#4F6BED]',
    ring: '#4F6BED',
  },
  user_management: {
    card: 'bg-[#F1EBFF]/65 border-[#8064D8]/20',
    bar: 'bg-[#8064D8]',
    pill: 'bg-white text-[#8064D8]',
    ring: '#8064D8',
  },
  payment_system: {
    card: 'bg-[#E7F6ED]/70 border-[#399B70]/20',
    bar: 'bg-[#399B70]',
    pill: 'bg-white text-[#399B70]',
    ring: '#399B70',
  },
  security: {
    card: 'bg-[#E4F7F3]/70 border-[#159D91]/20',
    bar: 'bg-[#159D91]',
    pill: 'bg-white text-[#159D91]',
    ring: '#159D91',
  },
  notifications: {
    card: 'bg-[#FCEBF3]/70 border-[#D96B9B]/20',
    bar: 'bg-[#D96B9B]',
    pill: 'bg-white text-[#C24D81]',
    ring: '#D96B9B',
  },
  admin_management: {
    card: 'bg-[#FFF2E2]/70 border-[#E99A42]/20',
    bar: 'bg-[#E99A42]',
    pill: 'bg-white text-[#C87922]',
    ring: '#E99A42',
  },
};

export function CompletenessScoreCard({
  completeness,
  compact = false,
}: CompletenessScoreCardProps) {
  const badgeTone =
    completeness.overall_percent >= 80
      ? 'border-[#399B70]/30 bg-[#E7F6ED] text-[#399B70]'
      : completeness.overall_percent >= 45
        ? 'border-[#4F6BED]/30 bg-[#EAF0FF] text-[#4F6BED]'
        : 'border-[#E99A42]/35 bg-[#FFF2E2] text-[#C87922]';

  return (
    <div className="min-w-0 rounded-2xl border border-[#EAECF2] bg-white p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <CircularProgressRing
            percent={completeness.overall_percent}
            size={compact ? 64 : 76}
            strokeWidth={7}
            label="Ready"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#73798C]">
              Requirement Completeness
            </p>
            <h3 className="mt-0.5 font-display text-sm font-bold text-[#20243A] sm:text-base">
              Project Requirement Completeness: {completeness.overall_percent}%
            </h3>
            <span
              className={`mt-1.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone}`}
            >
              {completeness.overall_percent >= 80 ? (
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              )}
              {completeness.overall_percent}% Coverage
            </span>
          </div>
        </div>
      </div>

      <div
        className={`mt-4 grid gap-2.5 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {completeness.breakdown.map((domain) => {
          const accent = DOMAIN_ACCENTS[domain.key] || DOMAIN_ACCENTS.core_features;
          return (
            <div
              key={domain.key}
              className={`min-w-0 rounded-xl border p-3 transition ${
                domain.applicable
                  ? accent.card
                  : 'border-[#EAECF2] bg-[#F6F7FB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-[#20243A]">
                  {domain.label}
                </span>
                {domain.applicable ? (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold shadow-sm ${accent.pill}`}
                  >
                    {domain.percent}%
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#73798C]">
                    N/A
                  </span>
                )}
              </div>

              {domain.applicable ? (
                <>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/90">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                      style={{ width: `${Math.min(100, Math.max(0, domain.percent))}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-[#73798C]">
                    {domain.covered}/{domain.target} expected signals
                  </p>
                  {!compact && domain.missing_items.length > 0 && (
                    <p
                      className="mt-1 truncate text-[11px] font-medium text-[#C87922]"
                      title={domain.missing_items.join(', ')}
                    >
                      Missing: {domain.missing_items.join(', ')}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-1.5 text-[11px] text-[#73798C]">
                  Optional for this project type.
                </p>
              )}
            </div>
          );
        })}
      </div>

      {completeness.critical_missing.length > 0 && (
        <div className="mt-3.5 rounded-xl border border-[#E99A42]/30 bg-[#FFF2E2] px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[#C87922]">
            Missing essentials ({completeness.critical_missing.length}):{' '}
          </span>
          <span className="text-[#20243A]">
            {completeness.critical_missing.join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
}
