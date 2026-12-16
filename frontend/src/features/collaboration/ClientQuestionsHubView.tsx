import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  GitPullRequest,
  Link2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AnalyzeResponse,
  ClarificationQuestion,
  CollaborationStateResponse,
  CreateShareLinkResponse,
  GenerateQuestionsResponse,
  PriorityLevel,
  SelectionMode,
  ShareKind,
  ShareVisibilityConfig,
} from '../../types/analysis';
import { formatQuestionsAsText } from '../../utils/briefSync';

interface ClientQuestionsHubViewProps {
  analysis: AnalyzeResponse | null;
  projectName: string;
  collabState: CollaborationStateResponse | null;
  collabLoading: boolean;
  generatedQuestionsResult: GenerateQuestionsResponse | null;
  generatingSmartQuestions: boolean;
  latestShareResult: CreateShareLinkResponse | null;
  onGenerateSmartQuestions: () => void;
  onAcceptGeneratedQuestions: (items: ClarificationQuestion[]) => void;
  onUpdateQuestionMeta: (
    id: string,
    updates: Partial<
      Pick<
        ClarificationQuestion,
        'question_title' | 'question' | 'why_needed' | 'priority' | 'options' | 'sent_status'
      >
    >,
  ) => void;
  onMoveQuestion: (id: string, dir: 'up' | 'down') => void;
  onDeleteQuestion: (id: string) => void;
  onAddQuestion: (
    priority: PriorityLevel,
    topic: string,
    question: string,
    options?: string[],
    selectionMode?: SelectionMode,
  ) => void;
  onMarkAllSent: () => void;
  onExportQuestionnairePdf: () => void;
  onCreateShareLink: (payload: {
    share_kind: ShareKind;
    title: string;
    expires_in_hours?: number | null;
    visibility_config: ShareVisibilityConfig;
    revision_summary: string;
  }) => Promise<CreateShareLinkResponse | null>;
  onRevokeShareLink: (shareId: string) => void;
  onRefreshCollabState: () => void;
  onReviewClientAnswer: (payload: {
    question_id: string;
    decision: 'accept' | 'edit_and_accept' | 'decline';
    final_selected_options: string[];
    final_custom_answer: string;
    review_note: string;
    promote_related_finding: boolean;
  }) => void;
  onGoToAnalysis: () => void;
  onOpenBriefPreview: () => void;
}

const DEFAULT_Q_VISIBILITY: ShareVisibilityConfig = {
  show_original_request: false,
  show_confirmed: true,
  show_unclear: true,
  show_missing: true,
  show_deliverables: false,
  show_scope_estimate: false,
  visible_brief_sections: [],
  allow_comments: true,
  allow_requirement_approval: false,
};

function priorityTone(priority: PriorityLevel): string {
  if (priority === 'HIGH') return 'bg-rose-50 text-rose-700 border-rose-200';
  if (priority === 'MEDIUM') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

function sentTone(status?: string): { label: string; cls: string } {
  switch (status) {
    case 'sent':
      return { label: 'Sent to Client', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
    case 'responded':
      return { label: 'Client Responded', cls: 'bg-violet-50 text-[#5B35F5] border-violet-200' };
    case 'accepted':
      return { label: 'Accepted in Brief', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'declined':
      return { label: 'Declined', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    default:
      return { label: 'Draft', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
}

export function ClientQuestionsHubView({
  analysis,
  projectName,
  collabState,
  collabLoading,
  generatedQuestionsResult,
  generatingSmartQuestions,
  latestShareResult,
  onGenerateSmartQuestions,
  onAcceptGeneratedQuestions,
  onUpdateQuestionMeta,
  onMoveQuestion,
  onDeleteQuestion,
  onAddQuestion,
  onMarkAllSent,
  onExportQuestionnairePdf,
  onCreateShareLink,
  onRevokeShareLink,
  onRefreshCollabState,
  onReviewClientAnswer,
  onGoToAnalysis,
  onOpenBriefPreview,
}: ClientQuestionsHubViewProps) {
  const [previewMode, setPreviewMode] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editQuestion, setEditQuestion] = useState('');
  const [editWhy, setEditWhy] = useState('');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('MEDIUM');
  const [editOptionsText, setEditOptionsText] = useState('');

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newPriority, setNewPriority] = useState<PriorityLevel>('MEDIUM');
  const [newTopic, setNewTopic] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newOptionsText, setNewOptionsText] = useState('');
  const [newSelectionMode, setNewSelectionMode] = useState<SelectionMode>('single');

  const [shareOpen, setShareOpen] = useState(false);
  const [shareTitle, setShareTitle] = useState('Client Clarification Questionnaire');
  const [shareExpiryHours, setShareExpiryHours] = useState<string>('168');
  const [sharingBusy, setSharingBusy] = useState(false);

  const [reviewingQId, setReviewingQId] = useState<string | null>(null);
  const [reviewCustomText, setReviewCustomText] = useState('');
  const [reviewSelectedOpts, setReviewSelectedOpts] = useState<string[]>([]);
  const [reviewNote, setReviewNote] = useState('');
  const [promoteFinding, setPromoteFinding] = useState(false);

  const questions = analysis?.questions || [];
  const respondedQuestions = useMemo(
    () => questions.filter((q) => q.sent_status === 'responded'),
    [questions],
  );
  const activeShareLinks = useMemo(
    () =>
      (collabState?.share_links || []).filter(
        (s) => s.share_kind === 'questionnaire' || s.share_kind === 'both',
      ),
    [collabState],
  );

  if (!analysis) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E8F0] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F1FF] text-[#6D4AFF]">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#1E2235]">No Client Request Analysed Yet</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563]">
          Analyse an unstructured client message first so BriefReady can generate evidence-linked
          clarification questions and shareable client questionnaires.
        </p>
        <button
          type="button"
          onClick={onGoToAnalysis}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-[#5B35F5]"
        >
          Go to Requirement Analysis
        </button>
      </div>
    );
  }

  const shareUrlForToken = (token: string) => `${window.location.origin}/?share=${encodeURIComponent(token)}`;

  const handleCopyAll = async () => {
    const text = formatQuestionsAsText(questions);
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleDownloadMarkdown = () => {
    const md = [
      `# Client Clarification Questionnaire — ${projectName || analysis.brief.project_type_label}`,
      '',
      ...(generatedQuestionsResult?.detected_conflicts?.length
        ? [
            '## Requirement Conflicts to Resolve',
            ...generatedQuestionsResult.detected_conflicts.map((c) => `- ${c}`),
            '',
          ]
        : []),
      ...questions.flatMap((q, i) => [
        `### ${i + 1}. [${q.priority}] ${q.question_title || q.related_topic}`,
        q.question,
        q.why_needed ? `> Why needed: ${q.why_needed}` : '',
        q.options.length > 0 ? `Options: ${q.options.join(' | ')}` : '',
        '',
      ]),
    ].join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'briefready-client-questionnaire.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  const startEdit = (q: ClarificationQuestion) => {
    setEditingId(q.id);
    setEditTitle(q.question_title || q.related_topic);
    setEditQuestion(q.question);
    setEditWhy(q.why_needed);
    setEditPriority(q.priority);
    setEditOptionsText(q.options.join(', '));
  };

  const saveEdit = (q: ClarificationQuestion) => {
    const nextOptions = editOptionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateQuestionMeta(q.id, {
      question_title: editTitle.trim() || q.related_topic,
      question: editQuestion.trim() || q.question,
      why_needed: editWhy.trim(),
      priority: editPriority,
      options: nextOptions,
    });
    setEditingId(null);
  };

  const submitCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.trim() || !newQuestionText.trim()) return;
    const opts = newOptionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onAddQuestion(newPriority, newTopic.trim(), newQuestionText.trim(), opts, newSelectionMode);
    setNewTopic('');
    setNewQuestionText('');
    setNewOptionsText('');
    setShowCustomForm(false);
  };

  const submitShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setSharingBusy(true);
    try {
      await onCreateShareLink({
        share_kind: 'questionnaire',
        title: shareTitle.trim() || 'Client Questionnaire',
        expires_in_hours: shareExpiryHours === 'none' ? null : Number(shareExpiryHours),
        visibility_config: DEFAULT_Q_VISIBILITY,
        revision_summary: 'Published questionnaire for client responses',
      });
    } finally {
      setSharingBusy(false);
    }
  };

  const startReview = (q: ClarificationQuestion) => {
    setReviewingQId(q.id);
    setReviewSelectedOpts(q.client_selected_options || []);
    setReviewCustomText(q.client_custom_answer || '');
    setReviewNote('');
    setPromoteFinding(false);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header & Primary Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-[#1E2235]">
              Client Questions &amp; AI Questionnaire Studio
            </h1>
            <span className="rounded-full border border-violet-200 bg-[#F4F1FF] px-2.5 py-0.5 text-xs font-medium text-[#5B35F5]">
              {questions.length} Questions
            </span>
            {respondedQuestions.length > 0 && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {respondedQuestions.length} Client Response(s) Pending Review
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#4B5563]">
            Detect hidden gaps &amp; conflicts, curate priority questions, share a zero-signup
            questionnaire link, and review client answers before updating confirmed scope.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGenerateSmartQuestions}
            disabled={generatingSmartQuestions}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#5B35F5] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generatingSmartQuestions ? 'Generating...' : 'AI Question Generator'}
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
          >
            <Eye className="h-3.5 w-3.5" />
            {previewMode ? 'Edit Queue' : 'Preview Questionnaire'}
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
          >
            {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedAll ? 'Copied' : 'Copy All'}
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
          >
            <FileText className="h-3.5 w-3.5" />
            .MD
          </button>
          <button
            type="button"
            onClick={onExportQuestionnairePdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </button>
          {collabState && (
            <button
              type="button"
              onClick={onRefreshCollabState}
              disabled={collabLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${collabLoading ? 'animate-spin' : ''}`} />
              Refresh Responses
            </button>
          )}
          <button
            type="button"
            onClick={() => setShareOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#6D4AFF] bg-[#F4F1FF] px-3 py-2 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
          >
            <Link2 className="h-3.5 w-3.5" />
            Share with Client
          </button>
        </div>
      </div>

      {/* Share Questionnaire Panel */}
      {shareOpen && (
        <div className="rounded-xl border border-violet-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E8F0] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#1E2235]">
                Share Client Questionnaire (Zero-Signup Client Link)
              </h2>
              <p className="text-xs text-[#4B5563]">
                Clients open the unique URL directly without creating an account and submit answers back to this project.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshCollabState}
              disabled={collabLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] px-2.5 py-1 text-xs font-medium text-[#4B5563] hover:bg-[#F8F8FB]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${collabLoading ? 'animate-spin' : ''}`} />
              Refresh Responses
            </button>
          </div>

          <form onSubmit={submitShare} className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4B5563]">Questionnaire Title</label>
              <input
                type="text"
                value={shareTitle}
                onChange={(e) => setShareTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-sm focus:border-[#6D4AFF] focus:outline-none"
                placeholder="e.g., Phase 1 Scope Clarification"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4B5563]">Link Expiration</label>
              <select
                value={shareExpiryHours}
                onChange={(e) => setShareExpiryHours(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-2 text-sm focus:border-[#6D4AFF] focus:outline-none"
              >
                <option value="24">24 Hours</option>
                <option value="72">3 Days</option>
                <option value="168">7 Days (Recommended)</option>
                <option value="720">30 Days</option>
                <option value="none">No Expiration</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
              <button
                type="submit"
                disabled={sharingBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {sharingBusy ? 'Generating Secure Link...' : 'Generate Client Questionnaire Link'}
              </button>
              <button
                type="button"
                onClick={onMarkAllSent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] px-3 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F8F8FB]"
              >
                Mark Drafts as Sent
              </button>
            </div>
          </form>

          {latestShareResult && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-emerald-800">
                    Active Questionnaire Share URL Ready
                  </span>
                  <p className="mt-0.5 break-all font-mono text-xs text-emerald-900">
                    {shareUrlForToken(latestShareResult.share_token)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(shareUrlForToken(latestShareResult.share_token));
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy Link'}
                  </button>
                  <a
                    href={shareUrlForToken(latestShareResult.share_token)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    Open Portal
                  </a>
                </div>
              </div>
            </div>
          )}

          {activeShareLinks.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
                Existing Questionnaire Links
              </p>
              {activeShareLinks.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#1E2235]">{s.title}</span>
                    <span className="ml-2 text-[#4B5563]">
                      ({s.share_token_preview} · v{s.published_version_number})
                    </span>
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        s.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {s.is_active ? 'Active' : 'Revoked'}
                    </span>
                  </div>
                  {s.is_active && (
                    <button
                      type="button"
                      onClick={() => onRevokeShareLink(s.id)}
                      className="rounded border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      Revoke Access
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI Generated Candidates & Conflict Detector Output */}
      {generatedQuestionsResult && (
        <div className="rounded-xl border border-violet-200 bg-[#FBF9FF] p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#6D4AFF]" />
                <h2 className="text-sm font-semibold text-[#1E2235]">
                  AI Question &amp; Conflict Suggestions
                </h2>
                <span className="rounded-full border border-violet-200 bg-white px-2 py-0.5 text-[11px] font-medium text-[#5B35F5]">
                  {generatedQuestionsResult.mode === 'llm+rules' ? 'AI + Rule Verified' : 'Deterministic Rule Mode'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#4B5563]">{generatedQuestionsResult.notice}</p>
            </div>
            {generatedQuestionsResult.generated_questions.length > 0 && (
              <button
                type="button"
                onClick={() => onAcceptGeneratedQuestions(generatedQuestionsResult.generated_questions)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B35F5]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add All ({generatedQuestionsResult.generated_questions.length}) to Questionnaire
              </button>
            )}
          </div>

          {generatedQuestionsResult.detected_conflicts.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                Detected Requirement Conflicts ({generatedQuestionsResult.detected_conflicts.length})
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-amber-900">
                {generatedQuestionsResult.detected_conflicts.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
          )}

          {generatedQuestionsResult.generated_questions.length > 0 ? (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {generatedQuestionsResult.generated_questions.map((gq) => (
                <div
                  key={gq.id}
                  className="flex flex-col justify-between rounded-lg border border-[#E6E8F0] bg-white p-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-[#1E2235]">
                        {gq.question_title || gq.related_topic}
                      </span>
                      <div className="flex items-center gap-1">
                        {gq.issue_type && (
                          <span className="rounded border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#5B35F5]">
                            {gq.issue_type.replace('_', ' ')}
                          </span>
                        )}
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityTone(
                            gq.priority,
                          )}`}
                        >
                          {gq.priority}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#1E2235]">{gq.question}</p>
                    <p className="mt-1 text-xs text-[#4B5563]">{gq.why_needed}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#F0F1F6] pt-2">
                    <span className="text-[11px] text-[#4B5563]">
                      {gq.options.length} suggested options
                    </span>
                    <button
                      type="button"
                      onClick={() => onAcceptGeneratedQuestions([gq])}
                      className="inline-flex items-center gap-1 rounded-md border border-[#6D4AFF] bg-[#F4F1FF] px-2.5 py-1 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
                    >
                      <Plus className="h-3 w-3" /> Add Question
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-xs font-medium text-emerald-700">
              All generated suggestions have been added to your questionnaire.
            </p>
          )}
        </div>
      )}

      {/* Client Response Review Inbox (Never Auto-Confirmed!) */}
      {respondedQuestions.length > 0 && (
        <div className="rounded-xl border border-violet-300 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitPullRequest className="h-4 w-4 text-[#6D4AFF]" />
              <h2 className="text-sm font-semibold text-[#1E2235]">
                Client Response Review Inbox ({respondedQuestions.length} awaiting your approval)
              </h2>
            </div>
            <span className="text-xs text-[#4B5563]">
              Client answers remain pending until you explicitly accept or edit them.
            </span>
          </div>

          <div className="mt-3 space-y-3">
            {respondedQuestions.map((q) => {
              const isOpen = reviewingQId === q.id;
              return (
                <div key={q.id} className="rounded-lg border border-violet-200 bg-[#FBF9FF] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-[#5B35F5]">
                        {q.question_title || q.related_topic}
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1E2235]">{q.question}</p>
                      <div className="mt-2 rounded-md border border-[#E6E8F0] bg-white p-2.5 text-xs text-[#1E2235]">
                        <p className="font-semibold text-[#4B5563]">Client Submitted Answer:</p>
                        {q.client_not_decided ? (
                          <p className="mt-1 italic text-amber-700">Marked "Not decided yet" by client.</p>
                        ) : (
                          <>
                            {q.client_selected_options && q.client_selected_options.length > 0 && (
                              <p className="mt-1">
                                Selected: <strong>{q.client_selected_options.join(', ')}</strong>
                              </p>
                            )}
                            {q.client_custom_answer && (
                              <p className="mt-1">Custom note: "{q.client_custom_answer}"</p>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {!isOpen && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onReviewClientAnswer({
                              question_id: q.id,
                              decision: 'accept',
                              final_selected_options: q.client_selected_options || [],
                              final_custom_answer: q.client_custom_answer || '',
                              review_note: 'Accepted by freelancer',
                              promote_related_finding: false,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept into Scope
                        </button>
                        <button
                          type="button"
                          onClick={() => startReview(q)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit &amp; Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onReviewClientAnswer({
                              question_id: q.id,
                              decision: 'decline',
                              final_selected_options: [],
                              final_custom_answer: '',
                              review_note: 'Declined — follow-up needed',
                              promote_related_finding: false,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <X className="h-3.5 w-3.5" /> Decline
                        </button>
                      </div>
                    )}
                  </div>

                  {isOpen && (
                    <div className="mt-3 space-y-2.5 rounded-lg border border-[#E6E8F0] bg-white p-3">
                      {q.options.length > 0 && (
                        <div>
                          <label className="text-xs font-medium text-[#4B5563]">
                            Adjust Selected Options
                          </label>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {q.options.map((opt) => {
                              const active = reviewSelectedOpts.includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    setReviewSelectedOpts((prev) =>
                                      prev.includes(opt)
                                        ? prev.filter((x) => x !== opt)
                                        : [...prev, opt],
                                    )
                                  }
                                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                                    active
                                      ? 'border-[#6D4AFF] bg-[#F4F1FF] text-[#5B35F5]'
                                      : 'border-[#E6E8F0] bg-white text-[#4B5563]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <div>
                        <label className="text-xs font-medium text-[#4B5563]">
                          Edited Final Answer Text
                        </label>
                        <input
                          type="text"
                          value={reviewCustomText}
                          onChange={(e) => setReviewCustomText(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={reviewNote}
                          onChange={(e) => setReviewNote(e.target.value)}
                          placeholder="Internal review note (optional)"
                          className="rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                        />
                        <label className="flex items-center gap-2 text-xs text-[#4B5563]">
                          <input
                            type="checkbox"
                            checked={promoteFinding}
                            onChange={(e) => setPromoteFinding(e.target.checked)}
                          />
                          Confirm linked requirement finding
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onReviewClientAnswer({
                              question_id: q.id,
                              decision: 'edit_and_accept',
                              final_selected_options: reviewSelectedOpts,
                              final_custom_answer: reviewCustomText,
                              review_note: reviewNote,
                              promote_related_finding: promoteFinding,
                            });
                            setReviewingQId(null);
                          }}
                          className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B35F5]"
                        >
                          Save &amp; Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewingQId(null)}
                          className="rounded-lg border border-[#E6E8F0] px-3 py-1.5 text-xs font-medium text-[#4B5563]"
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
      )}

      {/* Questionnaire List or Client Preview Mode */}
      {previewMode ? (
        <div className="rounded-xl border border-[#E6E8F0] bg-white p-6 shadow-sm">
          <div className="border-b border-[#E6E8F0] pb-4">
            <span className="rounded-full bg-[#F4F1FF] px-2.5 py-0.5 text-xs font-semibold text-[#5B35F5]">
              Client Preview Mode
            </span>
            <h2 className="mt-2 text-lg font-semibold text-[#1E2235]">
              {projectName || analysis.brief.project_type_label} — Clarification Questionnaire
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              This is how clients see your questions when opening a shared questionnaire link.
            </p>
          </div>
          <div className="mt-5 space-y-5">
            {questions.map((q, idx) => (
              <div key={q.id} className="rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#5B35F5]">
                    Question {idx + 1} · {q.question_title || q.related_topic}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${priorityTone(
                      q.priority,
                    )}`}
                  >
                    {q.priority}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-[#1E2235]">{q.question}</p>
                {q.why_needed && <p className="mt-1 text-xs text-[#4B5563]">{q.why_needed}</p>}
                {q.options.length > 0 && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt) => (
                      <div
                        key={opt}
                        className="rounded-md border border-[#D8DCE6] bg-white px-3 py-2 text-xs text-[#1E2235]"
                      >
                        {opt}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#1E2235]">
              Active Questionnaire Items ({questions.length})
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenBriefPreview}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-[#F8F8FB]"
              >
                View Brief Impact
              </button>
              <button
                type="button"
                onClick={() => setShowCustomForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B35F5]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Custom Question
              </button>
            </div>
          </div>

          {showCustomForm && (
            <form
              onSubmit={submitCustomQuestion}
              className="rounded-xl border border-violet-200 bg-white p-4 shadow-sm"
            >
              <h3 className="text-sm font-semibold text-[#1E2235]">Add Custom Question</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Title / Topic (e.g. Hosting & Domain)"
                  className="rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
                  className="rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
                >
                  <option value="HIGH">HIGH Priority</option>
                  <option value="MEDIUM">MEDIUM Priority</option>
                  <option value="LOW">LOW Priority</option>
                </select>
                <select
                  value={newSelectionMode}
                  onChange={(e) => setNewSelectionMode(e.target.value as SelectionMode)}
                  className="rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
                >
                  <option value="single">Single Choice</option>
                  <option value="multiple">Multiple Choice</option>
                </select>
                <input
                  type="text"
                  required
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="Write a clear, polite question for your client..."
                  className="rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  value={newOptionsText}
                  onChange={(e) => setNewOptionsText(e.target.value)}
                  placeholder="Suggested options (comma-separated)"
                  className="rounded-lg border border-[#D8DCE6] px-3 py-2 text-xs"
                />
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomForm(false)}
                  className="rounded-lg border border-[#E6E8F0] px-3 py-1.5 text-xs text-[#4B5563]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#6D4AFF] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#5B35F5]"
                >
                  Add to Questionnaire
                </button>
              </div>
            </form>
          )}

          {questions.map((q, index) => {
            const stBadge = sentTone(q.sent_status);
            const isEditing = editingId === q.id;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm transition hover:border-violet-200"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs sm:col-span-2"
                        placeholder="Question title"
                      />
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                        className="rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="LOW">LOW</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editQuestion}
                      onChange={(e) => setEditQuestion(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-sm font-medium"
                    />
                    <input
                      type="text"
                      value={editWhy}
                      onChange={(e) => setEditWhy(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                      placeholder="Why this clarification is required..."
                    />
                    <input
                      type="text"
                      value={editOptionsText}
                      onChange={(e) => setEditOptionsText(e.target.value)}
                      className="w-full rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                      placeholder="Comma-separated answer options"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#E6E8F0] px-3 py-1.5 text-xs text-[#4B5563]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(q)}
                        className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save Question
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#4B5563]">#{index + 1}</span>
                        <span className="text-xs font-semibold text-[#1E2235]">
                          {q.question_title || q.related_topic}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${priorityTone(
                            q.priority,
                          )}`}
                        >
                          {q.priority}
                        </span>
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-medium ${stBadge.cls}`}>
                          {stBadge.label}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {q.answer_status === 'answered'
                            ? 'Answered'
                            : q.answer_status === 'not_decided'
                            ? 'Not Decided'
                            : 'Open'}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#1E2235]">{q.question}</p>
                      {q.why_needed && (
                        <p className="text-xs text-[#4B5563]">Why required: {q.why_needed}</p>
                      )}
                      {q.options.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {q.options.map((opt) => {
                            const selected = q.selected_options.includes(opt);
                            return (
                              <span
                                key={opt}
                                className={`rounded border px-2 py-0.5 text-[11px] ${
                                  selected
                                    ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-700'
                                    : 'border-[#E6E8F0] bg-[#F8F8FB] text-[#4B5563]'
                                }`}
                              >
                                {opt}
                              </span>
                            );
                          })}
                        </div>
                      )}
                      {q.custom_answer && (
                        <p className="text-xs font-medium text-emerald-700">
                          Accepted Custom Answer: {q.custom_answer}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMoveQuestion(q.id, 'up')}
                        disabled={index === 0}
                        title="Move Up"
                        className="rounded border border-[#E6E8F0] p-1.5 text-[#4B5563] hover:bg-[#F8F8FB] disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveQuestion(q.id, 'down')}
                        disabled={index === questions.length - 1}
                        title="Move Down"
                        className="rounded border border-[#E6E8F0] p-1.5 text-[#4B5563] hover:bg-[#F8F8FB] disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(q)}
                        title="Edit Question"
                        className="rounded border border-[#E6E8F0] p-1.5 text-[#4B5563] hover:bg-[#F8F8FB]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteQuestion(q.id)}
                        title="Delete Question"
                        className="rounded border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
