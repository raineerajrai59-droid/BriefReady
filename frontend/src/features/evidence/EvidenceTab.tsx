import { useMemo, useState } from 'react';
import { HelpCircle, Layers, SearchCheck } from 'lucide-react';
import { ClarificationQuestion, FindingItem } from '../../types/analysis';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';

interface EvidenceTabProps {
  requestText: string;
  findings: FindingItem[];
  questions: ClarificationQuestion[];
  selectedFindingId: string | null;
  onSelectFinding: (findingId: string) => void;
}

interface TextSegment {
  text: string;
  finding: FindingItem | null;
  isFocused: boolean;
}

function buildHighlightSegments(
  text: string,
  candidates: FindingItem[],
  focusedId: string | null,
): TextSegment[] {
  const withOffsets = candidates.filter((f) => f.evidence !== null);
  if (withOffsets.length === 0) {
    return [{ text, finding: null, isFocused: false }];
  }

  const boundaries = new Set<number>([0, text.length]);
  withOffsets.forEach((f) => {
    if (f.evidence) {
      const s = Math.max(0, Math.min(text.length, f.evidence.start_char));
      const e = Math.max(s, Math.min(text.length, f.evidence.end_char));
      boundaries.add(s);
      boundaries.add(e);
    }
  });

  const sortedBounds = Array.from(boundaries).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < sortedBounds.length - 1; i++) {
    const start = sortedBounds[i];
    const end = sortedBounds[i + 1];
    if (start === end) continue;

    const covering = withOffsets.filter(
      (f) => f.evidence && f.evidence.start_char <= start && f.evidence.end_char >= end,
    );
    let chosen: FindingItem | null = null;
    if (covering.length > 0) {
      chosen =
        covering.find((f) => f.id === focusedId) ||
        covering.find((f) => f.status === 'unclear') ||
        covering[0];
    }

    segments.push({
      text: text.slice(start, end),
      finding: chosen,
      isFocused: Boolean(chosen && chosen.id === focusedId),
    });
  }

  return segments;
}

export function EvidenceTab({
  requestText,
  findings,
  questions,
  selectedFindingId,
  onSelectFinding,
}: EvidenceTabProps) {
  const [showAllHighlights, setShowAllHighlights] = useState(true);

  const effectiveSelectedId =
    selectedFindingId && findings.some((f) => f.id === selectedFindingId)
      ? selectedFindingId
      : findings[0]?.id ?? null;

  const selectedFinding = findings.find((f) => f.id === effectiveSelectedId) || null;
  const linkedQuestion = selectedFinding
    ? questions.find((q) => q.finding_id === selectedFinding.id) || null
    : null;

  const activeHighlights = useMemo(() => {
    if (showAllHighlights) {
      return findings.filter((f) => f.evidence !== null);
    }
    return selectedFinding && selectedFinding.evidence ? [selectedFinding] : [];
  }, [findings, selectedFinding, showAllHighlights]);

  const segments = useMemo(
    () => buildHighlightSegments(requestText, activeHighlights, effectiveSelectedId),
    [requestText, activeHighlights, effectiveSelectedId],
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <div className="rounded-2xl border border-[#EAECF2] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECF2] pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF0FF] text-[#4F6BED]">
                <SearchCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="font-display text-sm font-bold text-[#20243A]">
                Original Request with Verified Evidence Spans
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setShowAllHighlights((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAF0FF] px-3 py-1.5 text-xs font-semibold text-[#4F6BED] hover:bg-[#4F6BED] hover:text-white"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {showAllHighlights ? 'Highlighting: All Spans' : 'Highlighting: Selected Only'}
            </button>
          </div>

          <div
            className="mt-3 whitespace-pre-wrap rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-4 text-sm leading-relaxed text-[#20243A]"
            aria-label="Highlighted client request text"
          >
            {segments.map((seg, i) => {
              if (!seg.finding) {
                return <span key={i}>{seg.text}</span>;
              }
              const cls =
                seg.finding.status === 'confirmed'
                  ? 'evidence-highlight-confirmed'
                  : 'evidence-highlight-unclear';
              const activeCls = seg.isFocused ? 'evidence-highlight-active font-semibold' : '';
              return (
                <mark
                  key={i}
                  onClick={() => onSelectFinding(seg.finding!.id)}
                  title={`${seg.finding.title} (${seg.finding.status})`}
                  className={`cursor-pointer ${cls} ${activeCls}`}
                >
                  {seg.text}
                </mark>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#73798C]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#399B70]" />
              Confirmed Span
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E99A42]" />
              Unclear / Vague Span
            </span>
            <span>Click any highlighted phrase or card to inspect.</span>
          </div>
        </div>

        {selectedFinding && (
          <div className="rounded-2xl border border-[#4F6BED]/20 bg-[#EAF0FF]/35 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedFinding.status} />
                <PriorityBadge priority={selectedFinding.priority} />
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium capitalize text-[#73798C]">
                  Category: {selectedFinding.category}
                </span>
              </div>
              {selectedFinding.evidence && (
                <span className="font-mono text-xs text-[#4F6BED]">
                  Offsets [{selectedFinding.evidence.start_char}:{selectedFinding.evidence.end_char}]
                </span>
              )}
            </div>

            <h4 className="mt-2.5 font-display text-base font-bold text-[#20243A]">
              {selectedFinding.title}
            </h4>

            <div className="mt-2 rounded-xl border border-[#EAECF2] bg-white p-3 text-xs">
              <p className="font-semibold text-[#73798C]">Source Phrase:</p>
              <p className="mt-0.5 font-mono text-sm text-[#20243A]">
                {selectedFinding.evidence
                  ? `"${selectedFinding.source_phrase}"`
                  : 'Not specified in the original request.'}
              </p>
            </div>

            <div className="mt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#73798C]">
                Why It Received This Status
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#20243A]">
                {selectedFinding.explanation}
              </p>
            </div>

            {linkedQuestion ? (
              <div className="mt-3 rounded-xl border border-[#8064D8]/25 bg-[#F1EBFF] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8064D8]">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Related Clarification Question ({linkedQuestion.priority})
                </p>
                <p className="mt-1 text-xs font-semibold text-[#20243A]">
                  {linkedQuestion.question}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs font-semibold text-[#399B70]">
                No clarification needed — verified as a confirmed requirement.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 rounded-2xl border border-[#EAECF2] bg-[#F6F7FB]/80 p-4 lg:col-span-5">
        <h3 className="font-display text-sm font-bold text-[#20243A]">
          Select a Finding to Inspect ({findings.length})
        </h3>
        <div className="thin-scroll mt-3 max-h-[540px] space-y-2 overflow-y-auto pr-1">
          {findings.map((f) => {
            const isSelected = f.id === effectiveSelectedId;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFinding(f.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-[#4F6BED] bg-[#EAF0FF] shadow-sm'
                    : 'border-[#EAECF2] bg-white hover:border-[#4F6BED]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={f.status} />
                  <span className="text-[11px] font-medium capitalize text-[#73798C]">
                    {f.category}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#20243A]">{f.title}</p>
                <p className="mt-0.5 truncate font-mono text-xs text-[#73798C]">
                  {f.evidence ? `"${f.source_phrase}"` : f.source_phrase}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
