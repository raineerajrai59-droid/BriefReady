import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Link2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AnalyzeResponse,
  CollaborationStateResponse,
  CollaborationStatus,
  CreateShareLinkResponse,
  FindingItem,
  FindingStatus,
  ShareKind,
  ShareVisibilityConfig,
} from '../../types/analysis';

interface ClientReviewApprovalViewProps {
  analysis: AnalyzeResponse | null;
  projectName: string;
  collabState: CollaborationStateResponse | null;
  collabLoading: boolean;
  latestShareResult: CreateShareLinkResponse | null;
  onCreateShareLink: (payload: {
    share_kind: ShareKind;
    title: string;
    expires_in_hours?: number | null;
    visibility_config: ShareVisibilityConfig;
    revision_summary: string;
  }) => Promise<CreateShareLinkResponse | null>;
  onRevokeShareLink: (shareId: string) => void;
  onRefreshCollabState: () => void;
  onResolveFeedbackDecision: (payload: {
    finding_id: string;
    decision: 'accept_change' | 'reject_feedback' | 'mark_approved' | 'reset_pending';
    updated_title?: string | null;
    updated_explanation?: string | null;
    updated_status?: FindingStatus | null;
    freelancer_note: string;
  }) => void;
  onGoToAnalysis: () => void;
  onGoToVersions: () => void;
}

function collabBadge(status?: CollaborationStatus): { label: string; cls: string } {
  switch (status) {
    case 'approved':
      return { label: 'Approved', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
    case 'changes_requested':
      return { label: 'Changes Requested', cls: 'border-amber-200 bg-amber-50 text-amber-800' };
    case 'rejected':
      return { label: 'Rejected', cls: 'border-rose-200 bg-rose-50 text-rose-700' };
    default:
      return { label: 'Pending Review', cls: 'border-slate-200 bg-slate-100 text-slate-600' };
  }
}

function classifBadge(status: FindingStatus): { label: string; cls: string } {
  if (status === 'confirmed') return { label: 'Confirmed', cls: 'bg-emerald-50 text-emerald-700' };
  if (status === 'unclear') return { label: 'Unclear', cls: 'bg-amber-50 text-amber-700' };
  return { label: 'Missing', cls: 'bg-rose-50 text-rose-700' };
}

export function ClientReviewApprovalView({
  analysis,
  projectName,
  collabState,
  collabLoading,
  latestShareResult,
  onCreateShareLink,
  onRevokeShareLink,
  onRefreshCollabState,
  onResolveFeedbackDecision,
  onGoToAnalysis,
  onGoToVersions,
}: ClientReviewApprovalViewProps) {
  const [shareTitle, setShareTitle] = useState('Brief Review & Requirement Sign-Off');
  const [shareKind, setShareKind] = useState<ShareKind>('both');
  const [expiryHours, setExpiryHours] = useState<string>('168');
  const [revisionSummary, setRevisionSummary] = useState('Published updated brief for client approval');
  const [visibility, setVisibility] = useState<ShareVisibilityConfig>({
    show_original_request: true,
    show_confirmed: true,
    show_unclear: true,
    show_missing: true,
    show_deliverables: true,
    show_scope_estimate: false,
    visible_brief_sections: [],
    allow_comments: true,
    allow_requirement_approval: true,
  });
  const [creatingShare, setCreatingShare] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [filterCollab, setFilterCollab] = useState<'all' | CollaborationStatus>('all');
  const [editingFindingId, setEditingFindingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editExplanation, setEditExplanation] = useState('');
  const [freelancerNote, setFreelancerNote] = useState('');

  const findings = analysis?.findings || [];
  const reviewSubmissions = useMemo(
    () => (collabState?.submissions || []).filter((s) => s.submission_kind === 'brief_review'),
    [collabState],
  );

  const approvalCounts = useMemo(() => {
    const counts = { pending_review: 0, approved: 0, changes_requested: 0, rejected: 0 };
    for (const f of findings) {
      const st = f.collaboration_status || 'pending_review';
      counts[st] = (counts[st] || 0) + 1;
    }
    return counts;
  }, [findings]);

  const filteredFindings = useMemo(() => {
    if (filterCollab === 'all') return findings;
    return findings.filter((f) => (f.collaboration_status || 'pending_review') === filterCollab);
  }, [findings, filterCollab]);

  if (!analysis) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E8F0] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F1FF] text-[#6D4AFF]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#1E2235]">No Project Brief Ready for Review</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563]">
          Run client request analysis first to generate requirements and share your brief with
          clients for requirement-level approval.
        </p>
        <button
          type="button"
          onClick={onGoToAnalysis}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2 text-sm font-medium text-white hover:bg-[#5B35F5]"
        >
          Go to Requirement Analysis
        </button>
      </div>
    );
  }

  const shareUrlForToken = (token: string) => `${window.location.origin}/?share=${encodeURIComponent(token)}`;

  const handlePublishAndShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingShare(true);
    try {
      await onCreateShareLink({
        share_kind: shareKind,
        title: shareTitle.trim() || `${projectName || analysis.brief.project_type_label} Review`,
        expires_in_hours: expiryHours === 'none' ? null : Number(expiryHours),
        visibility_config: visibility,
        revision_summary: revisionSummary.trim() || 'Published brief for client review',
      });
    } finally {
      setCreatingShare(false);
    }
  };

  const openChangeEditor = (f: FindingItem) => {
    setEditingFindingId(f.id);
    setEditTitle(f.suggested_change_text || f.title);
    setEditExplanation(f.explanation);
    setFreelancerNote('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Status & Metrics Bar */}
      <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-[#1E2235]">
                Client Review &amp; Approval Workspace
              </h1>
              <span className="rounded-full border border-violet-200 bg-[#F4F1FF] px-2.5 py-0.5 text-xs font-medium text-[#5B35F5]">
                Working Revision v{collabState?.current_version ?? 1}
              </span>
            </div>
            <p className="mt-1 text-sm text-[#4B5563]">
              Share curated briefs via secure no-login client links, collect requirement-level
              approvals, and resolve client feedback without overwriting published snapshots.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshCollabState}
              disabled={collabLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${collabLoading ? 'animate-spin' : ''}`} />
              Sync Client Feedback
            </button>
            <button
              type="button"
              onClick={onGoToVersions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#6D4AFF] bg-[#F4F1FF] px-3 py-2 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
            >
              View Version History
            </button>
          </div>
        </div>

        {/* Collaboration Counts (strictly separate from classification) */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-xs font-medium text-slate-600">Pending Review</p>
            <p className="mt-0.5 text-xl font-bold text-slate-800">{approvalCounts.pending_review}</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
            <p className="text-xs font-medium text-emerald-700">Client Approved</p>
            <p className="mt-0.5 text-xl font-bold text-emerald-800">{approvalCounts.approved}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
            <p className="text-xs font-medium text-amber-800">Changes Requested</p>
            <p className="mt-0.5 text-xl font-bold text-amber-900">{approvalCounts.changes_requested}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
            <p className="text-xs font-medium text-rose-700">Rejected by Client</p>
            <p className="mt-0.5 text-xl font-bold text-rose-800">{approvalCounts.rejected}</p>
          </div>
        </div>
      </div>

      {/* Share & Publish Controls + Active Links */}
      <div className="grid gap-5 lg:grid-cols-12">
        <form
          onSubmit={handlePublishAndShare}
          className="space-y-4 rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-[#E6E8F0] pb-3">
            <Link2 className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-sm font-semibold text-[#1E2235]">
              Publish &amp; Share Brief for Client Review
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4B5563]">Portal Title</label>
              <input
                type="text"
                value={shareTitle}
                onChange={(e) => setShareTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B5563]">Link Scope</label>
              <select
                value={shareKind}
                onChange={(e) => setShareKind(e.target.value as ShareKind)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
              >
                <option value="both">Brief Review + Clarification Questionnaire</option>
                <option value="brief_review">Project Brief &amp; Requirement Approval Only</option>
                <option value="questionnaire">Client Questionnaire Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B5563]">Revision Note</label>
              <input
                type="text"
                value={revisionSummary}
                onChange={(e) => setRevisionSummary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
                placeholder="What changed in this published version?"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B5563]">Link Expiration</label>
              <select
                value={expiryHours}
                onChange={(e) => setExpiryHours(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
              >
                <option value="24">24 Hours</option>
                <option value="168">7 Days</option>
                <option value="720">30 Days</option>
                <option value="none">No Expiration</option>
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#4B5563]">
              Choose Which Project Information Is Visible to Client:
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#1E2235] sm:grid-cols-3">
              {[
                ['show_confirmed', 'Confirmed Items'],
                ['show_unclear', 'Unclear Items'],
                ['show_missing', 'Missing Gaps'],
                ['show_deliverables', 'Deliverables'],
                ['show_original_request', 'Original Client Text'],
                ['show_scope_estimate', 'Effort/Scope Estimate'],
                ['allow_comments', 'Allow Comments'],
                ['allow_requirement_approval', 'Allow Approve / Reject'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-[#E6E8F0] bg-[#F8F8FB] px-2.5 py-1.5"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(visibility[key as keyof ShareVisibilityConfig])}
                    onChange={(e) =>
                      setVisibility((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={creatingShare}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5B35F5] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {creatingShare
              ? 'Publishing Version & Creating Link...'
              : 'Publish New Version & Generate Client Link'}
          </button>

          {latestShareResult && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
              <p className="text-xs font-semibold text-emerald-800">
                Shareable Client Link (v{latestShareResult.published_version.version_number} published):
              </p>
              <p className="mt-1 break-all font-mono text-xs text-emerald-900">
                {shareUrlForToken(latestShareResult.share_token)}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(shareUrlForToken(latestShareResult.share_token));
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Copied' : 'Copy Client Link'}
                </button>
                <a
                  href={shareUrlForToken(latestShareResult.share_token)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open as Client
                </a>
              </div>
            </div>
          )}
        </form>

        {/* Active Links & Overall Client Review Submissions */}
        <div className="space-y-4 rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm lg:col-span-5">
          <h2 className="border-b border-[#E6E8F0] pb-3 text-sm font-semibold text-[#1E2235]">
            Shared Links &amp; Client Feedback History
          </h2>

          <div className="space-y-2">
            {(collabState?.share_links || []).length === 0 ? (
              <p className="rounded-lg bg-[#F8F8FB] p-3 text-xs text-[#4B5563]">
                No review links generated yet for this session.
              </p>
            ) : (
              (collabState?.share_links || []).map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1E2235]">{s.title}</p>
                    <p className="text-[11px] text-[#4B5563]">
                      v{s.published_version_number} · {s.share_kind.replace('_', ' ')} ·{' '}
                      {s.share_token_preview}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        s.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {s.is_active ? 'Active' : 'Revoked'}
                    </span>
                    {s.is_active && (
                      <button
                        type="button"
                        onClick={() => onRevokeShareLink(s.id)}
                        className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {reviewSubmissions.length > 0 && (
            <div className="space-y-2 border-t border-[#E6E8F0] pt-3">
              <p className="text-xs font-semibold text-[#4B5563]">Submitted Client Reviews</p>
              {reviewSubmissions.map((sub) => (
                <div key={sub.id} className="rounded-lg border border-violet-200 bg-[#FBF9FF] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1E2235]">
                      {sub.client_name} (v{sub.version_number})
                    </span>
                    <span className="text-[11px] text-[#4B5563]">
                      {new Date(sub.submitted_at).toLocaleString()}
                    </span>
                  </div>
                  {typeof sub.payload.overall_feedback === 'string' && sub.payload.overall_feedback && (
                    <p className="mt-1 italic text-[#4B5563]">"{sub.payload.overall_feedback}"</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Requirement-Level Client Approvals & Freelancer Resolution Inbox */}
      <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E8F0] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#1E2235]">
              Requirement-Level Approvals &amp; Suggested Changes
            </h2>
            <p className="text-xs text-[#4B5563]">
              Accept, modify, or decline client feedback. Approval states never falsify original evidence classification.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['changes_requested', 'Changes Requested'],
                ['rejected', 'Rejected'],
                ['approved', 'Approved'],
                ['pending_review', 'Pending'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterCollab(key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  filterCollab === key
                    ? 'bg-[#6D4AFF] text-white'
                    : 'border border-[#E6E8F0] bg-[#F8F8FB] text-[#4B5563]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredFindings.map((f) => {
            const cb = collabBadge(f.collaboration_status);
            const cl = classifBadge(f.status);
            const isEditing = editingFindingId === f.id;
            return (
              <div
                key={f.id}
                className="rounded-xl border border-[#E6E8F0] bg-white p-4 transition hover:border-violet-200"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#1E2235]">{f.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cb.cls}`}>
                        {cb.label}
                      </span>
                      <span className={`rounded px-2 py-0.5 text-[10px] font-medium ${cl.cls}`}>
                        Classification: {cl.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5563]">{f.explanation}</p>
                    {(f.client_feedback_note || f.suggested_change_text) && (
                      <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs">
                        {f.client_feedback_note && (
                          <p className="flex items-start gap-1.5 text-amber-900">
                            <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>
                              <strong>Client Note:</strong> {f.client_feedback_note}
                            </span>
                          </p>
                        )}
                        {f.suggested_change_text && (
                          <p className="mt-1 text-amber-950">
                            <strong>Suggested Modification:</strong> {f.suggested_change_text}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {collabState && !isEditing && (
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openChangeEditor(f)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#D8DCE6] bg-white px-2.5 py-1 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Apply / Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onResolveFeedbackDecision({
                            finding_id: f.id,
                            decision: 'mark_approved',
                            freelancer_note: 'Confirmed & marked approved',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Approved
                      </button>
                      {(f.collaboration_status === 'changes_requested' ||
                        f.collaboration_status === 'rejected') && (
                        <button
                          type="button"
                          onClick={() =>
                            onResolveFeedbackDecision({
                              finding_id: f.id,
                              decision: 'reject_feedback',
                              freelancer_note: 'Feedback declined by freelancer',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Decline Feedback
                        </button>
                      )}
                      {f.collaboration_status && f.collaboration_status !== 'pending_review' && (
                        <button
                          type="button"
                          onClick={() =>
                            onResolveFeedbackDecision({
                              finding_id: f.id,
                              decision: 'reset_pending',
                              freelancer_note: 'Reopened for client review',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                          title="Reset to Pending Review"
                        >
                          <RotateCcw className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing && (
                  <div className="mt-3 space-y-2.5 rounded-lg border border-violet-200 bg-[#FBF9FF] p-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs font-semibold"
                      placeholder="Updated requirement title"
                    />
                    <textarea
                      rows={2}
                      value={editExplanation}
                      onChange={(e) => setEditExplanation(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs"
                      placeholder="Updated specification / scope detail"
                    />
                    <input
                      type="text"
                      value={freelancerNote}
                      onChange={(e) => setFreelancerNote(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs"
                      placeholder="Revision note for audit history"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResolveFeedbackDecision({
                            finding_id: f.id,
                            decision: 'accept_change',
                            updated_title: editTitle.trim(),
                            updated_explanation: editExplanation.trim(),
                            freelancer_note: freelancerNote.trim() || 'Accepted suggested change',
                          });
                          setEditingFindingId(null);
                        }}
                        className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B35F5]"
                      >
                        Save Accepted Modification
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFindingId(null)}
                        className="rounded-lg border border-[#E6E8F0] bg-white px-3 py-1.5 text-xs text-[#4B5563]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
