import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FileWarning,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { ClarificationQuestion, DeliverableItem, ProjectBrief } from '../../types/analysis';
import { formatBriefAsText } from '../../utils/briefSync';
import { exportBriefPdf } from '../../services/api';

interface BriefTabProps {
  brief: ProjectBrief;
  questions: ClarificationQuestion[];
  deliverables: DeliverableItem[];
  onEditSection: (key: string, items: string[]) => void;
  onResetSection: (key: string) => void;
  onGenerateFinalBrief: () => void;
  generatingBrief: boolean;
  finalBriefGenerated: boolean;
  answeredCount: number;
  onOpenClientReview?: () => void;
  onOpenScopeCompare?: () => void;
}

export function BriefTab({
  brief,
  questions,
  deliverables,
  onEditSection,
  onResetSection,
  onGenerateFinalBrief,
  generatingBrief,
  finalBriefGenerated,
  answeredCount,
  onOpenClientReview,
  onOpenScopeCompare,
}: BriefTabProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftLines, setDraftLines] = useState('');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatBriefAsText(brief));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExportPdf = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await exportBriefPdf(brief, questions, deliverables);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'briefready-project-brief.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExporting(false);
    }
  };

  const tagBadge = (tag: string) => {
    if (tag === 'confirmed_only') {
      return (
        <span className="rounded-full bg-[#E7F6ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#399B70]">
          Confirmed Only
        </span>
      );
    }
    if (tag === 'to_be_clarified') {
      return (
        <span className="rounded-full bg-[#FFF2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A4D00]">
          To be clarified
        </span>
      );
    }
    if (tag === 'to_be_confirmed') {
      return (
        <span className="rounded-full bg-[#FCEBF3] px-2.5 py-0.5 text-[11px] font-semibold text-[#9D2F61]">
          To be confirmed
        </span>
      );
    }
    return (
      <span className="rounded-full bg-[#EAF0FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
        Mixed (Verified + Open)
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E99A42]/30 bg-[#FFF2E2]/70 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#9A4D00] shadow-sm">
            <FileWarning className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-bold tracking-wide text-[#9A4D00]">{brief.banner}</p>
            <p className="mt-0.5 text-xs text-[#475569]">
              Only verified Confirmed items appear as settled facts. Unclear items stay labelled
              &ldquo;To be clarified.&rdquo; and Missing items &ldquo;To be confirmed.&rdquo;
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            type="button"
            onClick={onGenerateFinalBrief}
            disabled={generatingBrief}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3F59D4] disabled:opacity-60"
          >
            {generatingBrief ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Generating...
              </>
            ) : (
              <>
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                {finalBriefGenerated ? 'Regenerate Brief' : 'Generate Final Project Brief'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#4F6BED] shadow-sm hover:bg-[#EAF0FF]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#399B70]" aria-hidden="true" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Brief
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8064D8] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#6E52C5] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {exporting ? 'Exporting PDF...' : 'Export PDF'}
          </button>

          {onOpenClientReview && (
            <button
              type="button"
              onClick={onOpenClientReview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#6D4AFF] bg-[#F4F1FF] px-3.5 py-2 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
            >
              Share for Client Review
            </button>
          )}

          {onOpenScopeCompare && (
            <button
              type="button"
              onClick={onOpenScopeCompare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAECF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#20243A] hover:bg-[#F8F8FB]"
            >
              Compare Versions
            </button>
          )}
        </div>
      </div>

      {finalBriefGenerated && (
        <div className="flex items-center gap-2 rounded-xl border border-[#399B70]/25 bg-[#E7F6ED] px-3.5 py-2.5 text-xs text-[#20243A]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#399B70]" aria-hidden="true" />
          <span>
            Final structured brief updated with <strong>{answeredCount}</strong> user-clarified
            answer(s). Unanswered items remain marked &ldquo;To be confirmed&rdquo;.
          </span>
        </div>
      )}

      {exportError && (
        <div role="alert" className="rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] px-3 py-2 text-xs text-[#9D2F61]">
          {exportError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {brief.sections.map((section, idx) => {
          const isEditing = editingKey === section.key;
          return (
            <div
              key={section.key}
              className="min-w-0 rounded-2xl border border-[#EAECF2] bg-[#F6F7FB]/55 p-4 transition hover:border-[#4F6BED]/35"
            >
              <div className="flex items-start justify-between gap-2 border-b border-[#EAECF2] pb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#20243A]">
                    {idx + 1}. {section.title}
                  </h3>
                  {tagBadge(section.status_tag)}
                  {section.user_edited && (
                    <span className="rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
                      User-edited
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {section.user_edited && !isEditing && (
                    <button
                      type="button"
                      onClick={() => onResetSection(section.key)}
                      title="Re-sync from findings"
                      className="rounded-lg bg-white p-1.5 text-[#475569] shadow-sm hover:text-[#4F6BED]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {!isEditing && (
                    <button
                      type="button"
                      aria-label={`Edit section ${section.title}`}
                      onClick={() => {
                        setEditingKey(section.key);
                        setDraftLines(section.items.join('\n'));
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#4F6BED] shadow-sm hover:bg-[#EAF0FF]"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2">
                  <textarea
                    rows={4}
                    aria-label={`Edit ${section.title}`}
                    value={draftLines}
                    onChange={(e) => setDraftLines(e.target.value)}
                    className="w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const cleaned = draftLines
                          .split('\n')
                          .map((l) => l.trim())
                          .filter(Boolean);
                        if (cleaned.length > 0) {
                          onEditSection(section.key, cleaned);
                        }
                        setEditingKey(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F59D4]"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Save Section
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#20243A]">
                  {section.items.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#4F6BED]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
