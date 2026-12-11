import { useState } from 'react';
import { Check, Edit3, Eye, ListChecks, MessageSquare, X } from 'lucide-react';
import { FindingItem, FindingStatus } from '../../types/analysis';
import { OriginBadge, PriorityBadge, StatusBadge } from '../../components/StatusBadge';

interface RequirementsTabProps {
  findings: FindingItem[];
  onUpdateFinding: (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status'>>,
  ) => void;
  onInspectEvidence: (findingId: string) => void;
  onJumpToQuestions: () => void;
}

export function RequirementsTab({
  findings,
  onUpdateFinding,
  onInspectEvidence,
  onJumpToQuestions,
}: RequirementsTabProps) {
  const [filter, setFilter] = useState<'all' | FindingStatus>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftExplanation, setDraftExplanation] = useState('');

  const filtered =
    filter === 'all' ? findings : findings.filter((f) => f.status === filter);

  const startEditing = (f: FindingItem) => {
    setEditingId(f.id);
    setDraftTitle(f.title);
    setDraftExplanation(f.explanation);
  };

  const saveEdit = (id: string) => {
    if (!draftTitle.trim()) return;
    onUpdateFinding(id, {
      title: draftTitle.trim(),
      explanation: draftExplanation.trim(),
    });
    setEditingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter requirements by status">
          {(['all', 'confirmed', 'unclear', 'missing'] as const).map((key) => {
            const count =
              key === 'all'
                ? findings.length
                : findings.filter((f) => f.status === key).length;
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${
                  active
                    ? 'border-[#4F6BED] bg-[#4F6BED] text-white'
                    : 'border-[#EAECF2] bg-[#F6F7FB] text-[#73798C] hover:bg-[#EAF0FF] hover:text-[#4F6BED]'
                }`}
              >
                {key} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onJumpToQuestions}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3F59D4]"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            Resolve Requirements
          </button>
          <p className="text-xs text-[#73798C]">
            Manual edits marked <strong className="text-[#4F6BED]">User-edited</strong>.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((f) => {
          const isEditing = editingId === f.id;
          const cardTint =
            f.status === 'confirmed'
              ? 'border-[#399B70]/25 bg-[#E7F6ED]/30 hover:border-[#399B70]/50'
              : f.status === 'unclear'
                ? 'border-[#E99A42]/25 bg-[#FFF2E2]/35 hover:border-[#E99A42]/50'
                : 'border-[#D96B9B]/25 bg-[#FCEBF3]/30 hover:border-[#D96B9B]/50';

          return (
            <div
              key={f.id}
              className={`rounded-2xl border p-4 transition ${cardTint}`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={f.status} />
                    <PriorityBadge priority={f.priority} />
                    <span className="rounded-full border border-[#EAECF2] bg-white px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#73798C]">
                      {f.category}
                    </span>
                    <OriginBadge origin={f.origin} userEdited={f.user_edited} />
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 pt-1">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#20243A]">Finding Title</span>
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-1.5 text-sm text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#20243A]">Explanation</span>
                        <textarea
                          rows={2}
                          value={draftExplanation}
                          onChange={(e) => setDraftExplanation(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-1.5 text-sm text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                        />
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(f.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F59D4]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#73798C]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h4 className="font-display text-sm font-bold text-[#20243A]">{f.title}</h4>
                      <div className="rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-xs text-[#20243A]">
                        <span className="font-semibold text-[#73798C]">Evidence: </span>
                        <span className="font-mono">
                          {f.evidence ? `"${f.source_phrase}"` : f.source_phrase}
                        </span>
                        {f.evidence && (
                          <span className="ml-2 text-[#73798C]">
                            [chars {f.evidence.start_char}–{f.evidence.end_char}]
                          </span>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-[#73798C]">{f.explanation}</p>
                      {f.why_needed && f.status !== 'confirmed' && (
                        <p className="text-xs text-[#73798C]">
                          <strong className="font-semibold text-[#20243A]">Why needed:</strong>{' '}
                          {f.why_needed}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <label className="flex items-center gap-1.5 text-xs text-[#73798C]">
                    <span className="font-medium">Status:</span>
                    <select
                      aria-label={`Change classification for ${f.title}`}
                      value={f.status}
                      onChange={(e) =>
                        onUpdateFinding(f.id, { status: e.target.value as FindingStatus })
                      }
                      className="rounded-xl border border-[#EAECF2] bg-white px-2.5 py-1 text-xs font-semibold text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="unclear">Unclear</option>
                      <option value="missing">Missing</option>
                    </select>
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditing(f)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-2.5 py-1 text-xs font-semibold text-[#20243A] hover:border-[#4F6BED]"
                      >
                        <Edit3 className="h-3 w-3" aria-hidden="true" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectEvidence(f.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#EAF0FF] px-2.5 py-1 text-xs font-semibold text-[#4F6BED] hover:bg-[#4F6BED] hover:text-white"
                    >
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      Evidence
                    </button>
                    {f.question_id && (
                      <button
                        type="button"
                        onClick={onJumpToQuestions}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#F1EBFF] px-2.5 py-1 text-xs font-semibold text-[#8064D8] hover:bg-[#8064D8] hover:text-white"
                      >
                        <MessageSquare className="h-3 w-3" aria-hidden="true" />
                        Answer Question
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
