import { AlertTriangle, CheckCircle2, HelpCircle, UserCheck } from 'lucide-react';
import { FindingStatus, OriginType, PriorityLevel } from '../types/analysis';

export function StatusBadge({ status }: { status: FindingStatus }) {
  if (status === 'confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#399B70]/25 bg-[#E7F6ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#399B70]">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#E99A42]/30 bg-[#FFF2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#C87922]">
        <AlertTriangle className="h-3 w-3 shrink-0 text-[#E99A42]" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#D96B9B]/30 bg-[#FCEBF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#C24D81]">
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      Missing
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  const styles: Record<PriorityLevel, string> = {
    HIGH: 'border-[#D96B9B]/30 bg-[#FCEBF3] text-[#C24D81]',
    MEDIUM: 'border-[#E99A42]/30 bg-[#FFF2E2] text-[#C87922]',
    LOW: 'border-[#EAECF2] bg-[#F6F7FB] text-[#73798C]',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${styles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function OriginBadge({ origin, userEdited }: { origin: OriginType; userEdited: boolean }) {
  if (userEdited || origin === 'user_edited') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#4F6BED]/25 bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
        <UserCheck className="h-3 w-3" aria-hidden="true" />
        User-edited
      </span>
    );
  }
  const labels: Record<OriginType, { text: string; cls: string }> = {
    'ai+verified': {
      text: 'AI-assisted · Verified',
      cls: 'border-[#8064D8]/25 bg-[#F1EBFF] text-[#8064D8]',
    },
    rule_detected: {
      text: 'Rule-detected',
      cls: 'border-[#159D91]/25 bg-[#E4F7F3] text-[#159D91]',
    },
    checklist_gap: {
      text: 'Checklist gap',
      cls: 'border-[#E99A42]/25 bg-[#FFF2E2] text-[#C87922]',
    },
    user_edited: {
      text: 'User-edited',
      cls: 'border-[#4F6BED]/25 bg-[#EAF0FF] text-[#4F6BED]',
    },
  };
  const cfg = labels[origin];
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${cfg.cls}`}>
      {cfg.text}
    </span>
  );
}
