import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  CollaborationStatus,
  PublicSharePortalResponse,
} from '../../types/analysis';
import {
  fetchPublicSharePortalApi,
  submitPublicBriefReviewApi,
  submitPublicQuestionnaireApi,
} from '../../services/api';

interface ClientPortalViewProps {
  shareToken: string;
  onExitToWorkspace?: () => void;
}

interface QuestionDraftAnswer {
  selected_options: string[];
  custom_answer: string;
  not_decided: boolean;
}

interface ReqDraftReview {
  collaboration_status: CollaborationStatus;
  comment: string;
  suggested_change_text: string;
}

export function ClientPortalView({ shareToken, onExitToWorkspace }: ClientPortalViewProps) {
  const [portal, setPortal] = useState<PublicSharePortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'questionnaire' | 'review'>('questionnaire');

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  // Questionnaire state
  const [answers, setAnswers] = useState<Record<string, QuestionDraftAnswer>>({});
  const [overallNote, setOverallNote] = useState('');
  const [qSubmitted, setQSubmitted] = useState<string | null>(null);
  const [qSubmitting, setQSubmitting] = useState(false);

  // Brief review state
  const [reqReviews, setReqReviews] = useState<Record<string, ReqDraftReview>>({});
  const [overallFeedback, setOverallFeedback] = useState('');
  const [rSubmitted, setRSubmitted] = useState<string | null>(null);
  const [rSubmitting, setRSubmitting] = useState(false);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const draftStorageKey = `briefready_client_draft_${shareToken.slice(0, 12)}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchPublicSharePortalApi(shareToken)
      .then((res) => {
        if (!active) return;
        setPortal(res);
        setActiveTab(res.share_kind === 'brief_review' ? 'review' : 'questionnaire');

        const initAns: Record<string, QuestionDraftAnswer> = {};
        for (const q of res.questions) {
          initAns[q.id] = {
            selected_options: q.client_selected_options || [],
            custom_answer: q.client_custom_answer || '',
            not_decided: Boolean(q.client_not_decided),
          };
        }
        const initRev: Record<string, ReqDraftReview> = {};
        for (const f of res.findings) {
          initRev[f.id] = {
            collaboration_status: f.collaboration_status || 'pending_review',
            comment: '',
            suggested_change_text: '',
          };
        }

        // Restore saved browser draft if available
        try {
          const saved = window.localStorage.getItem(draftStorageKey);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed.clientName) setClientName(parsed.clientName);
            if (parsed.clientEmail) setClientEmail(parsed.clientEmail);
            if (parsed.answers) Object.assign(initAns, parsed.answers);
            if (parsed.reqReviews) Object.assign(initRev, parsed.reqReviews);
          }
        } catch {
          // ignore localStorage issues
        }
        setAnswers(initAns);
        setReqReviews(initRev);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load shared client link.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareToken, draftStorageKey]);

  const saveDraftLocally = () => {
    try {
      window.localStorage.setItem(
        draftStorageKey,
        JSON.stringify({ clientName, clientEmail, answers, reqReviews }),
      );
    } catch {
      // ignore quota error
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8FB] p-6">
        <div className="rounded-xl border border-[#E6E8F0] bg-white px-8 py-6 text-center shadow-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#6D4AFF] border-t-transparent" />
          <p className="text-sm font-medium text-[#1E2235]">Loading shared project workspace...</p>
        </div>
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8FB] p-6">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-[#1E2235]">Client Link Unavailable</h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            {error || 'This share link is invalid, expired, or has been revoked by the project owner.'}
          </p>
          {onExitToWorkspace && (
            <button
              type="button"
              onClick={onExitToWorkspace}
              className="mt-5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5]"
            >
              Open BriefReady App
            </button>
          )}
        </div>
      </div>
    );
  }

  const toggleOption = (qId: string, opt: string, mode: 'single' | 'multiple') => {
    setAnswers((prev) => {
      const cur = prev[qId] || { selected_options: [], custom_answer: '', not_decided: false };
      let nextOpts: string[];
      if (mode === 'single') {
        nextOpts = cur.selected_options.includes(opt) ? [] : [opt];
      } else {
        nextOpts = cur.selected_options.includes(opt)
          ? cur.selected_options.filter((x) => x !== opt)
          : [...cur.selected_options, opt];
      }
      return {
        ...prev,
        [qId]: { ...cur, selected_options: nextOpts, not_decided: false },
      };
    });
  };

  const handleSubmitQuestionnaire = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (clientName.trim().length < 2) {
      setSubmitError('Please enter your name so your freelancer knows who responded.');
      return;
    }
    const payloadAnswers = portal.questions
      .map((q) => {
        const a = answers[q.id];
        if (!a) return null;
        if (!a.not_decided && a.selected_options.length === 0 && !a.custom_answer.trim()) {
          return null;
        }
        return {
          question_id: q.id,
          selected_options: a.selected_options,
          custom_answer: a.custom_answer.trim(),
          not_decided: a.not_decided,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (payloadAnswers.length === 0) {
      setSubmitError('Please answer at least one question or select "Not decided yet".');
      return;
    }

    setQSubmitting(true);
    try {
      const res = await submitPublicQuestionnaireApi(shareToken, {
        client_name: clientName.trim(),
        client_email: clientEmail.trim(),
        answers: payloadAnswers,
        overall_note: overallNote.trim(),
        idempotency_key: `q-${portal.share_id}-${portal.version_number}`,
      });
      setQSubmitted(res.message);
      saveDraftLocally();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit questionnaire.');
    } finally {
      setQSubmitting(false);
    }
  };

  const handleSubmitBriefReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (clientName.trim().length < 2) {
      setSubmitError('Please enter your name before submitting your brief review.');
      return;
    }
    const reviewsList = Object.entries(reqReviews)
      .filter(
        ([, r]) =>
          r.collaboration_status !== 'pending_review' ||
          r.comment.trim() ||
          r.suggested_change_text.trim(),
      )
      .map(([finding_id, r]) => ({
        finding_id,
        collaboration_status: r.collaboration_status,
        comment: r.comment.trim(),
        suggested_change_text: r.suggested_change_text.trim(),
      }));

    for (const r of reviewsList) {
      if (r.collaboration_status === 'rejected' && !r.comment) {
        setSubmitError('Please include a brief reason when rejecting a requirement.');
        return;
      }
    }

    setRSubmitting(true);
    try {
      const res = await submitPublicBriefReviewApi(shareToken, {
        client_name: clientName.trim(),
        client_email: clientEmail.trim(),
        overall_feedback: overallFeedback.trim(),
        requirement_reviews: reviewsList,
        idempotency_key: `rev-${portal.share_id}-${Date.now()}`,
      });
      setRSubmitted(res.message);
      saveDraftLocally();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit brief review.');
    } finally {
      setRSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8FB] px-4 py-6 sm:px-6">
      <a
        href="#portal-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#4E31D4] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <main id="portal-main-content" tabIndex={-1} className="mx-auto max-w-4xl space-y-5 focus:outline-none">
        {/* Top Portal Header */}
        <header className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#6D4AFF] text-sm font-bold text-white">
                B
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#5B35F5]">
                    BriefReady Client Portal · No Account Needed
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    v{portal.version_number} ({portal.version_label})
                  </span>
                </div>
                <h1 className="text-lg font-bold text-[#1E2235]">
                  {portal.project_name} — {portal.title}
                </h1>
              </div>
            </div>
            {portal.expires_at && (
              <span className="text-xs text-[#4B5563]">
                Link expires {new Date(portal.expires_at).toLocaleDateString()}
              </span>
            )}
          </div>

          {portal.project_description && (
            <p className="mt-2 text-sm text-[#4B5563]">{portal.project_description}</p>
          )}

          {/* Client Name & Email */}
          <div className="mt-4 grid gap-3 rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="portal-client-name" className="block text-xs font-medium text-[#4B5563]">
                Your Name <span className="text-rose-600" aria-hidden="true">*</span>
              </label>
              <input
                id="portal-client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Priya Verma"
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="portal-client-email" className="block text-xs font-medium text-[#4B5563]">
                Your Email (Optional)
              </label>
              <input
                id="portal-client-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="name@company.com"
                className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          {portal.share_kind === 'both' && (
            <div className="mt-4 flex gap-2 border-t border-[#E6E8F0] pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('questionnaire')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  activeTab === 'questionnaire'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'border border-[#E6E8F0] bg-white text-[#4B5563]'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                1. Clarification Questions ({portal.questions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('review')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                  activeTab === 'review'
                    ? 'bg-[#6D4AFF] text-white'
                    : 'border border-[#E6E8F0] bg-white text-[#4B5563]'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                2. Review &amp; Approve Requirements ({portal.findings.length})
              </button>
            </div>
          )}
        </header>

        {submitError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* SECTION A: Questionnaire */}
        {(portal.share_kind === 'questionnaire' ||
          (portal.share_kind === 'both' && activeTab === 'questionnaire')) && (
          <form onSubmit={handleSubmitQuestionnaire} className="space-y-4">
            {qSubmitted || portal.existing_questionnaire_submitted ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
                <h2 className="mt-2 text-base font-semibold text-emerald-900">
                  Questionnaire Responses Submitted
                </h2>
                <p className="mt-1 text-xs text-emerald-800">
                  {qSubmitted ||
                    'Your answers have been recorded for this link and are awaiting review by your project lead.'}
                </p>
              </div>
            ) : (
              <>
                {portal.questions.map((q, idx) => {
                  const ans = answers[q.id] || {
                    selected_options: [],
                    custom_answer: '',
                    not_decided: false,
                  };
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#5B35F5]">
                          Question {idx + 1} · {q.question_title || q.related_topic}
                        </span>
                        <span className="rounded border border-[#E6E8F0] bg-[#F8F8FB] px-2 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                          {q.priority} Priority
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#1E2235]">{q.question}</h3>
                      {q.why_needed && (
                        <p className="mt-1 text-xs text-[#4B5563]">{q.why_needed}</p>
                      )}

                      {q.options.length > 0 && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt) => {
                            const selected = ans.selected_options.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => toggleOption(q.id, opt, q.selection_mode)}
                                className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                                  selected
                                    ? 'border-[#6D4AFF] bg-[#F4F1FF] text-[#5B35F5]'
                                    : 'border-[#E6E8F0] bg-white text-[#1E2235] hover:bg-[#F8F8FB]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={ans.custom_answer}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                ...ans,
                                custom_answer: e.target.value,
                                not_decided: false,
                              },
                            }))
                          }
                          placeholder="Or write a custom answer / clarification..."
                          className="flex-1 rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-[#4B5563]">
                          <input
                            type="checkbox"
                            checked={ans.not_decided}
                            onChange={(e) =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: {
                                  selected_options: [],
                                  custom_answer: '',
                                  not_decided: e.target.checked,
                                },
                              }))
                            }
                          />
                          Not decided yet
                        </label>
                      </div>
                    </div>
                  );
                })}

                <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
                  <label className="block text-xs font-semibold text-[#1E2235]">
                    Additional Notes for the Team (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={overallNote}
                    onChange={(e) => setOverallNote(e.target.value)}
                    placeholder="Any extra context, reference links, or priorities..."
                    className="mt-1.5 w-full rounded-lg border border-[#D8DCE6] p-2.5 text-xs"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={saveDraftLocally}
                      className="rounded-lg border border-[#E6E8F0] px-3 py-2 text-xs font-medium text-[#4B5563] hover:bg-[#F8F8FB]"
                    >
                      Save Draft in Browser
                    </button>
                    <button
                      type="submit"
                      disabled={qSubmitting}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5] disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {qSubmitting ? 'Submitting...' : 'Submit Clarification Responses'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </form>
        )}

        {/* SECTION B: Project Brief & Requirement Approval */}
        {(portal.share_kind === 'brief_review' ||
          (portal.share_kind === 'both' && activeTab === 'review')) && (
          <form onSubmit={handleSubmitBriefReview} className="space-y-4">
            {rSubmitted && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="mr-1.5 inline h-4 w-4 text-emerald-600" />
                {rSubmitted}
              </div>
            )}

            {portal.request_text && (
              <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[#4B5563]">
                  Original Request Reference
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-xs text-[#1E2235]">
                  {portal.request_text}
                </p>
              </div>
            )}

            {portal.brief && (
              <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 border-b border-[#E6E8F0] pb-3">
                  <FileText className="h-4 w-4 text-[#6D4AFF]" />
                  <h2 className="text-sm font-semibold text-[#1E2235]">
                    Structured Project Brief ({portal.brief.project_type_label})
                  </h2>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {portal.brief.sections.map((sec) => (
                    <div key={sec.key} className="rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-3">
                      <h3 className="text-xs font-semibold text-[#1E2235]">{sec.title}</h3>
                      {sec.items.length > 0 ? (
                        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-[#4B5563]">
                          {sec.items.map((it, i) => (
                            <li key={i}>{it}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-[#4B5563]">{sec.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Individual Requirements & Approval Controls */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#1E2235]">
                Requirements Review ({portal.findings.length})
              </h2>
              {portal.findings.map((f) => {
                const draft = reqReviews[f.id] || {
                  collaboration_status: f.collaboration_status || 'pending_review',
                  comment: '',
                  suggested_change_text: '',
                };
                return (
                  <div
                    key={f.id}
                    className="rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#1E2235]">{f.title}</span>
                          <span className="rounded bg-[#F8F8FB] px-2 py-0.5 text-[10px] font-medium uppercase text-[#4B5563]">
                            {f.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#4B5563]">{f.explanation}</p>
                      </div>

                      {portal.visibility_config.allow_requirement_approval && (
                        <div className="flex shrink-0 flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setReqReviews((prev) => ({
                                ...prev,
                                [f.id]: { ...draft, collaboration_status: 'approved' },
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              draft.collaboration_status === 'approved'
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReqReviews((prev) => ({
                                ...prev,
                                [f.id]: { ...draft, collaboration_status: 'changes_requested' },
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              draft.collaboration_status === 'changes_requested'
                                ? 'border-amber-600 bg-amber-600 text-white'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            Request Changes
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setReqReviews((prev) => ({
                                ...prev,
                                [f.id]: { ...draft, collaboration_status: 'rejected' },
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                              draft.collaboration_status === 'rejected'
                                ? 'border-rose-600 bg-rose-600 text-white'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>

                    {portal.visibility_config.allow_comments && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="flex items-center gap-1.5 rounded-lg border border-[#D8DCE6] px-2.5 py-1.5">
                          <MessageSquare className="h-3.5 w-3.5 text-[#4B5563]" />
                          <input
                            type="text"
                            value={draft.comment}
                            onChange={(e) =>
                              setReqReviews((prev) => ({
                                ...prev,
                                [f.id]: { ...draft, comment: e.target.value },
                              }))
                            }
                            placeholder={
                              draft.collaboration_status === 'rejected'
                                ? 'Reason required when rejecting...'
                                : 'Add comment on this requirement...'
                            }
                            className="w-full text-xs focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={draft.suggested_change_text}
                          onChange={(e) =>
                            setReqReviews((prev) => ({
                              ...prev,
                              [f.id]: { ...draft, suggested_change_text: e.target.value },
                            }))
                          }
                          placeholder="Suggest modification wording (optional)..."
                          className="rounded-lg border border-[#D8DCE6] px-3 py-1.5 text-xs"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Overall Feedback & Submit */}
            <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
              <label className="block text-xs font-semibold text-[#1E2235]">
                Overall Review Summary
              </label>
              <textarea
                rows={3}
                value={overallFeedback}
                onChange={(e) => setOverallFeedback(e.target.value)}
                placeholder="Share your overall sign-off feedback or next priorities..."
                className="mt-1.5 w-full rounded-lg border border-[#D8DCE6] p-2.5 text-xs"
              />
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={rSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {rSubmitting ? 'Submitting Feedback...' : 'Submit Brief Review & Approvals'}
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
