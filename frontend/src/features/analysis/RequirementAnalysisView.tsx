import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  AnalyzeResponse,
  AnswerStatus,
  DeliverableItem,
  FeatureCatalogItem,
  FindingItem,
  FindingStatus,
  HealthResponse,
  PriorityLevel,
  ProjectTypeHint,
  ReadinessInsights,
  RequirementComment,
  SelectionMode,
} from '../../types/analysis';
import { ClarificationStats } from '../../utils/briefSync';
import { DEMO_EXAMPLES } from '../../utils/examples';
import { EXTRA_SCENARIOS } from '../projects/NewProjectView';
import { ClarificationProgressBar } from '../../components/ClarificationProgressBar';
import { StatusBadge } from '../../components/StatusBadge';
import { OverviewTab } from './OverviewTab';
import { RequirementGraphWorkspace } from './RequirementGraphWorkspace';
import { EvidenceTab } from '../evidence/EvidenceTab';
import { QuestionsTab } from '../questions/QuestionsTab';
import { BriefTab } from '../brief/BriefTab';
import { DeliverablesTab } from '../deliverables/DeliverablesTab';
import { ReadinessInsightsCard } from '../insights/ReadinessInsightsCard';

export type AnalysisSubTab =
  | 'overview'
  | 'requirements'
  | 'evidence'
  | 'questions'
  | 'brief'
  | 'deliverables';

interface RequirementAnalysisViewProps {
  projectName: string;
  onChangeProjectName: (name: string) => void;
  requestText: string;
  onChangeRequestText: (text: string) => void;
  projectTypeHint: ProjectTypeHint;
  onChangeProjectTypeHint: (hint: ProjectTypeHint) => void;
  maxChars: number;
  loading: boolean;
  error: string | null;
  health: HealthResponse | null;
  analysis: AnalyzeResponse | null;
  clarificationStats: ClarificationStats | null;
  readinessInsights: ReadinessInsights;
  activeSubTab: AnalysisSubTab;
  onChangeSubTab: (tab: AnalysisSubTab) => void;
  selectedFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  commentsByFinding: Record<string, RequirementComment[]>;
  onAddComment: (findingId: string, text: string) => void;
  onAnalyse: () => void;
  onUpdateFinding: (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status' | 'priority' | 'category'>>,
  ) => void;
  onAddRequirement: (params: {
    title: string;
    description: string;
    category: string;
    status: FindingStatus;
    priority: PriorityLevel;
  }) => void;
  onSaveQuestionAnswer: (
    id: string,
    payload: {
      selected_options: string[];
      custom_answer: string;
      not_decided: boolean;
      answer_status: AnswerStatus;
    },
  ) => void;
  onReopenQuestion: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onDeleteQuestion: (id: string) => void;
  onMoveQuestion: (id: string, direction: 'up' | 'down') => void;
  onAddQuestion: (
    priority: PriorityLevel,
    topic: string,
    question: string,
    options?: string[],
    selectionMode?: SelectionMode,
  ) => void;
  onGenerateFinalBrief: () => void;
  generatingBrief: boolean;
  briefGenError: string | null;
  finalBriefGenerated: boolean;
  onEditBriefSection: (key: string, items: string[]) => void;
  onResetBriefSection: (key: string) => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverable: (
    id: string,
    updates: Partial<Pick<DeliverableItem, 'description' | 'notes'>>,
  ) => void;
  onRemoveOptionalDeliverable: (id: string) => void;
  onAddDeliverable: (
    name: string,
    description: string,
    group: DeliverableItem['group'],
  ) => void;
  featureNameById: Record<string, string>;
  suggestedFeatures: FeatureCatalogItem[];
  onGoToFeatureLibrary: () => void;
  onOpenQuestionsStudio?: () => void;
  onOpenClientReview?: () => void;
  onOpenScopeCompare?: () => void;
}

export function RequirementAnalysisView({
  projectName,
  onChangeProjectName,
  requestText,
  onChangeRequestText,
  projectTypeHint,
  onChangeProjectTypeHint,
  maxChars,
  loading,
  error,
  health,
  analysis,
  clarificationStats,
  readinessInsights,
  activeSubTab,
  onChangeSubTab,
  selectedFindingId,
  onSelectFinding,
  commentsByFinding,
  onAddComment,
  onAnalyse,
  onUpdateFinding,
  onAddRequirement,
  onSaveQuestionAnswer,
  onReopenQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onMoveQuestion,
  onAddQuestion,
  onGenerateFinalBrief,
  generatingBrief,
  briefGenError,
  finalBriefGenerated,
  onEditBriefSection,
  onResetBriefSection,
  onToggleDeliverable,
  onUpdateDeliverable,
  onRemoveOptionalDeliverable,
  onAddDeliverable,
  featureNameById,
  suggestedFeatures,
  onGoToFeatureLibrary,
  onOpenQuestionsStudio,
  onOpenClientReview,
  onOpenScopeCompare,
}: RequirementAnalysisViewProps) {
  const [inputExpanded, setInputExpanded] = useState(!analysis);
  const charCount = requestText.length;
  const isOverLimit = charCount > maxChars;

  const detectedFindings = analysis
    ? analysis.findings.filter((f) => f.status !== 'missing')
    : [];
  const missingFindings = analysis
    ? analysis.findings.filter((f) => f.status === 'missing')
    : [];

  const subTabs: Array<{ id: AnalysisSubTab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'requirements', label: 'Requirements & Graph', badge: analysis?.counts.total_findings },
    { id: 'evidence', label: 'Evidence Highlighter' },
    { id: 'questions', label: 'Client Questions', badge: analysis?.questions.length },
    { id: 'brief', label: 'Project Brief' },
    { id: 'deliverables', label: 'Deliverables', badge: analysis?.deliverables.length },
  ];

  const handleInspectFinding = (id: string) => {
    onSelectFinding(id);
    onChangeSubTab('evidence');
  };

  return (
    <div className="space-y-5">
      {/* Client Requirement Input Card */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-sm font-bold text-[#181826]">
              Client Requirement Input
            </h2>
            {!inputExpanded && analysis && (
              <p className="mt-0.5 max-w-full break-words text-xs text-[#475569] sm:truncate">
                &ldquo;{analysis.request_text}&rdquo;
              </p>
            )}
          </div>

          {analysis && (
            <button
              type="button"
              onClick={() => setInputExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-1.5 text-xs font-semibold text-[#181826] transition hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
            >
              {inputExpanded ? (
                <>
                  Collapse Input <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Edit Request <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>

        {(inputExpanded || !analysis) && (
          <div className="mt-4 space-y-3 border-t border-[#E5E7EB] pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <label className="block sm:col-span-5">
                <span className="block text-xs font-semibold text-[#181826]">Project Name</span>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => onChangeProjectName(e.target.value)}
                  placeholder="Optional project title..."
                  maxLength={120}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-sm text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-4">
                <span className="block text-xs font-semibold text-[#181826]">Project Type</span>
                <select
                  aria-label="Project Type"
                  value={projectTypeHint}
                  onChange={(e) => onChangeProjectTypeHint(e.target.value as ProjectTypeHint)}
                  className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-sm font-medium text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
                >
                  <option value="auto">Auto-detect from request</option>
                  <option value="website">Website</option>
                  <option value="ecommerce">E-Commerce</option>
                  <option value="mobile_app">Mobile Application</option>
                  <option value="general_software">General Software</option>
                </select>
              </label>

              <div className="flex items-end sm:col-span-3">
                <button
                  type="button"
                  onClick={onAnalyse}
                  disabled={loading || isOverLimit}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5B39E6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Analysing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Analyse Request
                    </>
                  )}
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="client-request-input"
                  className="text-xs font-semibold text-[#181826]"
                >
                  Client Request Message
                </label>
                <span
                  className={`font-mono text-[11px] ${
                    isOverLimit ? 'font-semibold text-rose-600' : 'text-[#475569]'
                  }`}
                >
                  {charCount.toLocaleString()} / {maxChars.toLocaleString()} chars
                </span>
              </div>
              <textarea
                id="client-request-input"
                rows={4}
                value={requestText}
                onChange={(e) => onChangeRequestText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                    e.preventDefault();
                    onAnalyse();
                  }
                }}
                placeholder="Paste a client message (e.g., 'Build a modern website for my restaurant quickly.')"
                className="mt-1 w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3 text-sm leading-relaxed text-[#181826] placeholder:text-[#525C6B] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-[#475569]">Examples:</span>
              {[...DEMO_EXAMPLES, ...EXTRA_SCENARIOS].map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onChangeRequestText(ex.text);
                    onChangeProjectTypeHint(ex.projectTypeHint);
                  }}
                  className="rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1 text-xs font-medium text-[#181826] transition hover:border-[#6D4AFF] hover:bg-[#F3F0FF] hover:text-[#6D4AFF]"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={onAnalyse}
                  className="inline-flex shrink-0 items-center gap-1 rounded bg-white px-2.5 py-1 font-semibold text-rose-700 shadow-sm"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-[#475569]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                {health?.ai_configured
                  ? `Privacy Notice: Pasted requests are sent only to ${health.ai_provider} for extraction and never logged or stored during analysis.`
                  : 'Privacy Notice: Analysis executes locally in deterministic rule-only fallback mode with zero server persistence.'}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Analysing requirements">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-xl border border-[#E5E7EB] bg-white p-5"
            >
              <div className="h-3.5 w-32 rounded-full bg-[#F3F0FF]" />
              <div className="mt-3 h-4 w-3/4 rounded-full bg-[#F8F8FB]" />
              <div className="mt-2 h-4 w-1/2 rounded-full bg-[#F8F8FB]" />
            </div>
          ))}
        </div>
      )}

      {/* Results Breakdown */}
      {analysis && !loading && (
        <div className="space-y-5">
          {/* Structured 4-Card Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Project Type Identification */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                    Project Type Identification
                  </p>
                  <h3 className="mt-0.5 font-display text-base font-bold text-[#181826]">
                    {analysis.discovery?.archetype_label || analysis.brief.project_type_label}
                  </h3>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    analysis.meta.mode === 'llm+rules'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {analysis.meta.notice}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                {analysis.project_type_reason}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.confirmed} Confirmed
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  {analysis.counts.unclear} Unclear
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.missing} Missing
                </span>
              </div>
            </div>

            {/* Suggested Features + Feature Library CTA */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                    Suggested Features &amp; Discovery
                  </p>
                  <span className="rounded bg-[#F3F0FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#6D4AFF]">
                    {suggestedFeatures.length} suggested
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(analysis.discovery?.detected_feature_ids || []).map((fid) => (
                    <span
                      key={fid}
                      className="rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2.5 py-0.5 text-xs font-semibold text-[#6D4AFF]"
                    >
                      {featureNameById[fid] || fid}
                    </span>
                  ))}
                  {suggestedFeatures.slice(0, 5).map((feat) => (
                    <span
                      key={feat.id}
                      className="rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-0.5 text-xs font-medium text-[#181826]"
                    >
                      + {feat.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                <span className="text-xs text-[#475569]">
                  Configure dependencies &amp; custom features
                </span>
                <button
                  type="button"
                  onClick={onGoToFeatureLibrary}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5B39E6]"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Explore Feature Library
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Detected Requirements */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Detected Requirements ({detectedFindings.length})
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('evidence')}
                  className="text-xs font-semibold text-[#6D4AFF] hover:underline"
                >
                  Inspect evidence →
                </button>
              </div>
              {detectedFindings.length === 0 ? (
                <p className="mt-2 text-xs text-[#475569]">
                  No explicit functional phrase verified yet — review Missing decisions.
                </p>
              ) : (
                <ul className="mt-2.5 space-y-1.5">
                  {detectedFindings.slice(0, 4).map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => handleInspectFinding(f.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-1.5 text-left text-xs hover:border-[#6D4AFF]"
                      >
                        <span className="truncate font-semibold text-[#181826]">{f.title}</span>
                        <StatusBadge status={f.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Missing Requirements */}
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                  Missing Requirements ({missingFindings.length})
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('questions')}
                  className="text-xs font-semibold text-[#6D4AFF] hover:underline"
                >
                  Answer questions →
                </button>
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {missingFindings.slice(0, 4).map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-1.5 text-xs"
                  >
                    <span className="truncate font-semibold text-[#181826]">{f.title}</span>
                    <span className="shrink-0 rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                      Not specified
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Clarification Progress Bar */}
          {clarificationStats && (
            <ClarificationProgressBar
              stats={clarificationStats}
              onResolveClick={() => onChangeSubTab('questions')}
              onGenerateBriefClick={onGenerateFinalBrief}
              generatingBrief={generatingBrief}
              showResolveButton={activeSubTab !== 'questions'}
            />
          )}

          {briefGenError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{briefGenError}</span>
            </div>
          )}

          {/* Workspace Tabs */}
          <div className="min-w-0 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-card">
            <div
              role="tablist"
              aria-label="Requirement analysis detail sections"
              className="flex gap-1.5 overflow-x-auto border-b border-[#E5E7EB] bg-[#F8F8FB] px-4 py-2.5"
            >
              {subTabs.map((tab) => {
                const selected = activeSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onChangeSubTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-[13px] ${
                      selected
                        ? 'bg-[#6D4AFF] text-white shadow-sm'
                        : 'text-[#475569] hover:bg-white hover:text-[#181826]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-white text-[#475569]'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 sm:p-6">
              {activeSubTab === 'overview' && (
                <div className="space-y-5">
                  <ReadinessInsightsCard
                    insights={readinessInsights}
                    onJumpToQuestions={() => onChangeSubTab('questions')}
                    onJumpToFeatures={onGoToFeatureLibrary}
                  />
                  <OverviewTab
                    analysis={analysis}
                    onSelectTab={(t) => {
                      if (
                        t === 'requirements' ||
                        t === 'evidence' ||
                        t === 'questions' ||
                        t === 'brief' ||
                        t === 'deliverables'
                      ) {
                        onChangeSubTab(t);
                      }
                    }}
                    onInspectFinding={handleInspectFinding}
                  />
                </div>
              )}

              {activeSubTab === 'requirements' && (
                <RequirementGraphWorkspace
                  projectTitle={projectName || analysis.brief.project_type_label}
                  requestText={analysis.request_text}
                  findings={analysis.findings}
                  questions={analysis.questions}
                  selectedFindingId={selectedFindingId}
                  onSelectFinding={onSelectFinding}
                  commentsByFinding={commentsByFinding}
                  onAddComment={onAddComment}
                  onUpdateFinding={onUpdateFinding}
                  onAddRequirement={onAddRequirement}
                  onInspectEvidence={handleInspectFinding}
                  onJumpToQuestions={() => onChangeSubTab('questions')}
                />
              )}

              {activeSubTab === 'evidence' && (
                <EvidenceTab
                  requestText={analysis.request_text}
                  findings={analysis.findings}
                  questions={analysis.questions}
                  selectedFindingId={selectedFindingId}
                  onSelectFinding={onSelectFinding}
                />
              )}

              {activeSubTab === 'questions' && (
                <QuestionsTab
                  questions={analysis.questions}
                  onSaveAnswer={onSaveQuestionAnswer}
                  onReopenQuestion={onReopenQuestion}
                  onEditQuestion={onEditQuestion}
                  onDeleteQuestion={onDeleteQuestion}
                  onMoveQuestion={onMoveQuestion}
                  onAddQuestion={onAddQuestion}
                  onGenerateFinalBrief={onGenerateFinalBrief}
                  generatingBrief={generatingBrief}
                  onOpenQuestionsStudio={onOpenQuestionsStudio}
                />
              )}

              {activeSubTab === 'brief' && (
                <BriefTab
                  brief={analysis.brief}
                  questions={analysis.questions}
                  deliverables={analysis.deliverables}
                  onEditSection={onEditBriefSection}
                  onResetSection={onResetBriefSection}
                  onGenerateFinalBrief={onGenerateFinalBrief}
                  generatingBrief={generatingBrief}
                  finalBriefGenerated={finalBriefGenerated}
                  answeredCount={clarificationStats?.answeredQuestions ?? 0}
                  onOpenClientReview={onOpenClientReview}
                  onOpenScopeCompare={onOpenScopeCompare}
                />
              )}

              {activeSubTab === 'deliverables' && (
                <DeliverablesTab
                  deliverables={analysis.deliverables}
                  onToggleComplete={onToggleDeliverable}
                  onUpdateDeliverable={onUpdateDeliverable}
                  onRemoveOptional={onRemoveOptionalDeliverable}
                  onAddDeliverable={onAddDeliverable}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
