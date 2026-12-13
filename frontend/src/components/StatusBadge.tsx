import { AlertTriangle, CheckCircle2, Cpu, HelpCircle, UserCheck } from 'lucide-react';
import { FindingStatus, OriginType, PriorityLevel, SourceOriginType } from '../types/analysis';

export function StatusBadge({ status }: { status: FindingStatus }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      Missing
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const styles: Record<PriorityLevel, string> = {
    HIGH: 'border-rose-200 bg-rose-50 text-rose-700',
    MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
    LOW: 'border-slate-200 bg-slate-50 text-slate-600',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function OriginBadge({
  origin,
  userEdited,
  sourceType,
}: {
  origin: OriginType;
  userEdited: boolean;
  sourceType?: SourceOriginType;
}) {
  if (userEdited || origin === 'user_edited' || sourceType === 'user_added') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#6D4AFF]">
        <UserCheck className="h-3 w-3" aria-hidden="true" />
        User-edited
      </span>
    );
  }
  if (sourceType === 'checklist_inference' || sourceType === 'ai_inference' || origin === 'checklist_gap') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">
        <Cpu className="h-3 w-3" aria-hidden="true" />
        AI / Checklist Inference
      </span>
    );
  }
  const labels: Record<OriginType, { text: string; cls: string }> = {
    'ai+verified': {
      text: 'Verified AI Extract',
      cls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    rule_detected: {
      text: 'Rule-verified',
      cls: 'border-slate-200 bg-slate-50 text-slate-700',
    },
    checklist_gap: {
      text: 'Checklist inference',
      cls: 'border-violet-200 bg-violet-50 text-violet-700',
    },
    user_edited: {
      text: 'User-edited',
      cls: 'border-[#DDD6FE] bg-[#F3F0FF] text-[#6D4AFF]',
    },
  };
  const cfg = labels[origin];
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${cfg.cls}`}>
      {cfg.text}
    </span>
  );
}
