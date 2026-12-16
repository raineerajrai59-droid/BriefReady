import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  GitFork,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import {
  ClarificationQuestion,
  FindingItem,
  FindingStatus,
  PriorityLevel,
  RequirementComment,
} from '../../types/analysis';
import { OriginBadge, PriorityBadge, StatusBadge } from '../../components/StatusBadge';

interface RequirementDetailPanelProps {
  finding: FindingItem | null;
  allFindings: FindingItem[];
  linkedQuestion: ClarificationQuestion | null;
  comments: RequirementComment[];
  onSelectFinding: (id: string) => void;
  onUpdateFinding: (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status' | 'priority' | 'category'>>,
  ) => void;
  onAddComment: (findingId: string, text: string) => void;
  onInspectEvidence: (findingId: string) => void;
  onJumpToQuestions: () => void;
}

const CATEGORIES = [
  'purpose',
  'scope',
  'feature',
  'deliverable',
  'design',
  'timeline',
  'responsibility',
  'constraint',
  'integration',
  'acceptance',
  'decision',
];

export function RequirementDetailPanel({
  finding,
  allFindings,
  linkedQuestion,
  comments,
  onSelectFinding,
  onUpdateFinding,
  onAddComment,
  onInspectEvidence,
  onJumpToQuestions,
}: RequirementDetailPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftExplanation, setDraftExplanation] = useState('');
  const [draftCategory, setDraftCategory] = useState('scope');
  const [draftPriority, setDraftPriority] = useState<PriorityLevel>('MEDIUM');
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    setEditing(false);
    if (finding) {
      setDraftTitle(finding.title);
      setDraftExplanation(finding.explanation);
      setDraftCategory(finding.category);
      setDraftPriority(finding.priority);
    }
  }, [finding]);

  if (!finding) {
    return (
      <div className="flex h-full min-h-[320px] items-center justify-center rounded-xl border border-dashed border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#475569]">
        Select any requirement node or list item to inspect evidence, dependencies, editable fields, and notes.
      </div>
    );
  }

  const byId = new Map(allFindings.map((f) => [f.id, f]));
  const parentItem = finding.parent_id ? byId.get(finding.parent_id) : null;
  const depItems = (finding.depends_on ?? []).map((id) => byId.get(id)).filter(Boolean) as FindingItem[];
  const dependentItems = allFindings.filter((f) => (f.depends_on ?? []).includes(finding.id));

  const saveEdit = () => {
    if (!draftTitle.trim()) return;
    onUpdateFinding(finding.id, {
      title: draftTitle.trim(),
      explanation: draftExplanation.trim(),
      category: draftCategory,
      priority: draftPriority,
    });
    setEditing(false);
  };

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(finding.id, commentText);
    setCommentText('');
  };

  return (
    <aside
      aria-label="Selected requirement details"
      className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-card"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] bg-[#F8F8FB] px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#6D4AFF] ring-1 ring-[#E5E7EB]">
              {finding.id}
            </span>
            <StatusBadge status={finding.status} />
            <PriorityBadge priority={finding.priority} />
            {finding.collaboration_status && finding.collaboration_status !== 'pending_review' && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  finding.collaboration_status === 'approved'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : finding.collaboration_status === 'changes_requested'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                Client: {finding.collaboration_status.replace('_', ' ')}
              </span>
            )}
          </div>
          <div className="mt-1.5">
            <OriginBadge
              origin={finding.origin}
              userEdited={finding.user_edited}
              sourceType={finding.source_type}
            />
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181826] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
          >
            <Edit3 className="h-3 w-3" aria-hidden="true" />
            Edit
          </button>
        )}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {editing ? (
          <div className="space-y-3 rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/40 p-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-[#181826]">Title</span>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#181826]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] font-semibold text-[#181826]">Category</span>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs capitalize text-[#181826]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-[#181826]">Priority</span>
                <select
                  value={draftPriority}
                  onChange={(e) => setDraftPriority(e.target.value as PriorityLevel)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs font-semibold text-[#181826]"
                >
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] font-semibold text-[#181826]">Description &amp; Rationale</span>
              <textarea
                rows={3}
                value={draftExplanation}
                onChange={(e) => setDraftExplanation(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#181826]"
              />
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={saveEdit}
                className="inline-flex items-center gap-1 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5B39E6]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#475569]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div>
            <h4 className="font-display text-sm font-bold text-[#181826]">{finding.title}</h4>
            <p className="mt-1 leading-relaxed text-[#475569]">{finding.explanation}</p>
            {finding.why_needed && (
              <p className="mt-2 rounded-lg bg-[#F8F8FB] px-2.5 py-2 text-[11px] text-[#475569]">
                <strong className="text-[#181826]">Why needed:</strong> {finding.why_needed}
              </p>
            )}
          </div>
        )}

        {/* Quick Status Switcher */}
        <div className="space-y-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#475569]">Classification Status</span>
            <select
              aria-label={`Change classification for ${finding.title}`}
              value={finding.status}
              onChange={(e) =>
                onUpdateFinding(finding.id, { status: e.target.value as FindingStatus })
              }
              className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#181826] focus:border-[#6D4AFF] focus:outline-none"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          {finding.client_feedback_note && (
            <p className="rounded border border-amber-200 bg-amber-50/70 px-2 py-1 text-[11px] text-amber-900">
              <strong>Client Review Note:</strong> {finding.client_feedback_note}
            </p>
          )}
        </div>

        {/* Evidence Box */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Original Request Evidence
            </span>
            {finding.evidence && (
              <button
                type="button"
                onClick={() => onInspectEvidence(finding.id)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D4AFF] hover:underline"
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                Highlighter
              </button>
            )}
          </div>
          <p className="mt-1.5 rounded-lg bg-[#F8F8FB] p-2 font-mono text-[11px] text-[#181826]">
            {finding.evidence
              ? `"${finding.source_phrase}" [chars ${finding.evidence.start_char}–${finding.evidence.end_char}]`
              : 'Not specified in the original request.'}
          </p>
          {finding.reasoning && (
            <p className="mt-2 text-[11px] text-[#475569]">
              <strong className="text-[#181826]">Origin Trace:</strong> {finding.reasoning}
            </p>
          )}
        </div>

        {/* Parent & Dependency Links */}
        {(parentItem || depItems.length > 0 || dependentItems.length > 0) && (
          <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-white p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              <GitFork className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
              Relationships &amp; Dependencies
            </p>

            {parentItem && (
              <div>
                <span className="text-[10px] font-semibold text-[#475569]">Parent Requirement:</span>
                <button
                  type="button"
                  onClick={() => onSelectFinding(parentItem.id)}
                  className="mt-1 block w-full truncate rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1 text-left text-[11px] font-medium text-[#181826] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
                >
                  {parentItem.id}: {parentItem.title}
                </button>
              </div>
            )}

            {depItems.length > 0 && (
              <div>
                <span className="text-[10px] font-semibold text-[#475569]">Depends On:</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {depItems.map((dep) => (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectFinding(dep.id)}
                      className="rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4E31D4] hover:bg-[#6D4AFF] hover:text-white"
                    >
                      {dep.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {dependentItems.length > 0 && (
              <div>
                <span className="text-[10px] font-semibold text-[#475569]">Impacts / Blocks:</span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {dependentItems.map((dep) => (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => onSelectFinding(dep.id)}
                      className="rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2 py-0.5 text-[11px] font-medium text-[#475569] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
                    >
                      {dep.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Linked Question */}
        {linkedQuestion && (
          <div className="rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/55 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6D4AFF]">
              Clarification Question ({linkedQuestion.priority})
            </p>
            <p className="mt-1 font-medium text-[#181826]">{linkedQuestion.question}</p>
            <button
              type="button"
              onClick={onJumpToQuestions}
              className="mt-2 inline-flex items-center gap-1 rounded-md bg-[#6D4AFF] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#5B39E6]"
            >
              Answer Question →
            </button>
          </div>
        )}

        {/* Comments & Review Notes */}
        <div className="space-y-2.5 border-t border-[#E5E7EB] pt-3">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
            <MessageSquare className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
            Comments &amp; Notes ({comments.length})
          </p>

          {comments.length > 0 && (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-2.5">
                  <div className="flex items-center justify-between text-[10px] text-[#475569]">
                    <span className="font-semibold text-[#181826]">{c.author}</span>
                    <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#475569]">{c.text}</p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={submitComment} className="flex gap-1.5">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add clarification note..."
              aria-label="Add requirement comment or note"
              className="min-w-0 flex-1 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1.5 text-xs text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Post comment"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#6D4AFF] px-2.5 py-1.5 text-white hover:bg-[#5B39E6]"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
