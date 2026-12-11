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
  HealthResponse,
  PriorityLevel,
  ProjectTypeHint,
  SelectionMode,
} from '../../types/analysis';
import { ClarificationStats } from '../../utils/briefSync';
import { DEMO_EXAMPLES } from '../../utils/examples';
import { EXTRA_SCENARIOS } from '../projects/NewProjectView';
import { getArchetypeVisual } from '../discovery/categoryMapping';
import { ClarificationProgressBar } from '../../components/ClarificationProgressBar';
import { StatusBadge } from '../../components/StatusBadge';
import { OverviewTab } from './OverviewTab';
import { RequirementsTab } from './RequirementsTab';
import { EvidenceTab } from '../evidence/EvidenceTab';
import { QuestionsTab } from '../questions/QuestionsTab';
import { BriefTab } from '../brief/BriefTab';
import { DeliverablesTab } from '../deliverables/DeliverablesTab';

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
  activeSubTab: AnalysisSubTab;
  onChangeSubTab: (tab: AnalysisSubTab) => void;
  selectedFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  onAnalyse: () => void;
  onUpdateFinding: (
    findingId: string,
    updates: Partial<Pick<FindingItem, 'title' | 'explanation' | 'status'>>,
  ) => void;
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
  activeSubTab,
  onChangeSubTab,
  selectedFindingId,
  onSelectFinding,
  onAnalyse,
  onUpdateFinding,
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

  const archVisual = getArchetypeVisual(analysis?.discovery?.archetype_id || 'general');
  const ArchIcon = archVisual.icon;

  const subTabs: Array<{ id: AnalysisSubTab; label: string; badge?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'requirements', label: 'Requirements', badge: analysis?.counts.total_findings },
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
      <section className="rounded-2xl border border-[#EAECF2] bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#20243A]">
              Client Requirement Input
            </h2>
            {!inputExpanded && analysis && (
              <p className="mt-0.5 max-w-2xl truncate text-xs text-[#73798C]">
                &ldquo;{analysis.request_text}&rdquo;
              </p>
            )}
          </div>

          {analysis && (
            <button
              type="button"
              onClick={() => setInputExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#20243A] transition hover:border-[#4F6BED] hover:text-[#4F6BED]"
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
          <div className="mt-4 space-y-3 border-t border-[#EAECF2] pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <label className="block sm:col-span-5">
                <span className="block text-xs font-semibold text-[#20243A]">Project Name</span>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => onChangeProjectName(e.target.value)}
                  placeholder="Optional project title..."
                  maxLength={120}
                  className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-2 text-sm text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="block sm:col-span-4">
                <span className="block text-xs font-semibold text-[#20243A]">Project Type</span>
                <select
                  aria-label="Project Type"
                  value={projectTypeHint}
                  onChange={(e) => onChangeProjectTypeHint(e.target.value as ProjectTypeHint)}
                  className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-2 text-sm font-medium text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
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
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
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
                  className="text-xs font-semibold text-[#20243A]"
                >
                  Client Request Message
                </label>
                <span
                  className={`font-mono text-[11px] ${
                    isOverLimit ? 'font-semibold text-[#D9534F]' : 'text-[#73798C]'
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
                className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3.5 text-sm leading-relaxed text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-[#73798C]">Examples:</span>
              {[...DEMO_EXAMPLES, ...EXTRA_SCENARIOS].map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onChangeRequestText(ex.text);
                    onChangeProjectTypeHint(ex.projectTypeHint);
                  }}
                  className="rounded-full border border-[#EAECF2] bg-[#F6F7FB] px-3 py-1 text-xs font-medium text-[#20243A] transition hover:border-[#4F6BED]/40 hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start justify-between gap-3 rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] p-3 text-xs text-[#C24D81]"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={onAnalyse}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-[#C24D81] shadow-sm"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-[#73798C]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#399B70]" aria-hidden="true" />
              <span>
                {health?.ai_configured
                  ? `Privacy Notice: Pasted requests are sent only to ${health.ai_provider} for extraction and never persisted on BriefReady servers.`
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
              className="h-36 animate-pulse rounded-2xl border border-[#EAECF2] bg-white p-5"
            >
              <div className="h-3.5 w-32 rounded-full bg-[#EAF0FF]" />
              <div className="mt-3 h-4 w-3/4 rounded-full bg-[#F6F7FB]" />
              <div className="mt-2 h-4 w-1/2 rounded-full bg-[#F6F7FB]" />
            </div>
          ))}
        </div>
      )}

      {/* Results Breakdown */}
      {analysis && !loading && (
        <div className="space-y-5">
          {/* Colorful 4-Card Section 5 Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 1. Project Type Identification (Soft Blue) */}
            <div className="rounded-2xl border border-[#4F6BED]/20 bg-gradient-to-br from-[#EAF0FF]/85 to-white p-4 shadow-card">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${archVisual.iconBg} ${archVisual.iconText}`}
                  >
                    <ArchIcon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#4F6BED]">
                      Project Type Identification
                    </p>
                    <h3 className="font-display text-base font-bold text-[#20243A]">
                      {analysis.discovery?.archetype_label || analysis.brief.project_type_label}
                    </h3>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    analysis.meta.mode === 'llm+rules'
                      ? 'bg-[#E7F6ED] text-[#399B70]'
                      : 'bg-[#FFF2E2] text-[#C87922]'
                  }`}
                >
                  {analysis.meta.notice}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-[#73798C]">
                {analysis.project_type_reason}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F6ED] px-2.5 py-0.5 font-semibold text-[#399B70]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.confirmed} Confirmed
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF2E2] px-2.5 py-0.5 font-semibold text-[#C87922]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#E99A42]" aria-hidden="true" />
                  {analysis.counts.unclear} Unclear
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEBF3] px-2.5 py-0.5 font-semibold text-[#C24D81]">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.missing} Missing
                </span>
              </div>
            </div>

            {/* 2. Suggested Features + CTA to Feature Library (Soft Purple) */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#8064D8]/25 bg-gradient-to-br from-[#F1EBFF]/90 to-white p-4 shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#8064D8] shadow-sm">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#8064D8]">
                      Suggested Features &amp; Discovery
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#8064D8] shadow-sm">
                    {suggestedFeatures.length} suggested
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(analysis.discovery?.detected_feature_ids || []).map((fid) => (
                    <span
                      key={fid}
                      className="rounded-full border border-[#4F6BED]/25 bg-[#EAF0FF] px-2.5 py-0.5 text-xs font-semibold text-[#4F6BED]"
                    >
                      {featureNameById[fid] || fid}
                    </span>
                  ))}
                  {suggestedFeatures.slice(0, 5).map((feat) => (
                    <span
                      key={feat.id}
                      className="rounded-full border border-[#8064D8]/20 bg-white px-2.5 py-0.5 text-xs font-medium text-[#20243A]"
                    >
                      + {feat.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#8064D8]/15 pt-3">
                <span className="text-xs text-[#73798C]">
                  Explore pastel feature cards &amp; dependencies
                </span>
                <button
                  type="button"
                  onClick={onGoToFeatureLibrary}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4]"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Explore Feature Library
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* 3. Detected Requirements (Soft Green) */}
            <div className="rounded-2xl border border-[#399B70]/25 bg-[#E7F6ED]/50 p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#399B70]">
                  Detected Requirements ({detectedFindings.length})
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('evidence')}
                  className="text-xs font-semibold text-[#399B70] hover:underline"
                >
                  Inspect evidence →
                </button>
              </div>
              {detectedFindings.length === 0 ? (
                <p className="mt-2 text-xs text-[#73798C]">
                  No specific functional phrase detected yet — inspect Missing decisions below.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {detectedFindings.slice(0, 5).map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => handleInspectFinding(f.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-left text-xs shadow-sm transition hover:border-[#4F6BED]"
                      >
                        <span className="truncate font-semibold text-[#20243A]">{f.title}</span>
                        <StatusBadge status={f.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 4. Missing Requirements (Soft Orange/Pink) */}
            <div className="rounded-2xl border border-[#E99A42]/25 bg-[#FFF2E2]/65 p-4 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C87922]">
                  Missing Requirements ({missingFindings.length})
                </p>
                <button
                  type="button"
                  onClick={() => onChangeSubTab('questions')}
                  className="text-xs font-semibold text-[#C87922] hover:underline"
                >
                  Answer questions →
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {missingFindings.slice(0, 5).map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-xs shadow-sm"
                  >
                    <span className="truncate font-semibold text-[#20243A]">{f.title}</span>
                    <span className="shrink-0 rounded-full bg-[#FCEBF3] px-2 py-0.5 text-[10px] font-semibold text-[#C24D81]">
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
              className="flex items-center gap-2 rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] px-4 py-2.5 text-xs text-[#C24D81]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{briefGenError}</span>
            </div>
          )}

          {/* Detailed Verification Pill Tabs */}
          <div className="min-w-0 overflow-hidden rounded-2xl border border-[#EAECF2] bg-white shadow-card">
            <div
              role="tablist"
              aria-label="Requirement analysis detail sections"
              className="flex gap-1.5 overflow-x-auto border-b border-[#EAECF2] bg-[#F6F7FB]/80 px-4 py-2.5"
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
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-[13px] ${
                      selected
                        ? 'bg-[#4F6BED] text-white shadow-sm'
                        : 'text-[#73798C] hover:bg-white hover:text-[#20243A]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-white text-[#73798C]'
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
              )}

              {activeSubTab === 'requirements' && (
                <RequirementsTab
                  findings={analysis.findings}
                  onUpdateFinding={onUpdateFinding}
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
