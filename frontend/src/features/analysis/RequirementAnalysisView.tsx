import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  GitFork,
  HelpCircle,
  Layers,
  Quote,
  Sparkles,
} from 'lucide-react';
import {
  AnalyzeResponse,
  AnswerStatus,
  DeliverableItem,
  FeatureCatalogItem,
  FeatureDependencyAlert,
  FeatureRecommendationItem,
  FindingItem,
  FindingStatus,
  PriorityLevel,
  ReadinessInsights,
  RequirementComment,
  SavedProjectRecord,
  SelectionMode,
} from '../../types/analysis';
import { ClarificationStats } from '../../utils/briefSync';
import { ClarificationProgressBar } from '../../components/ClarificationProgressBar';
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
  activeProjectId: string | null;
  projectName: string;
  savedProjects: SavedProjectRecord[];
  onSelectSavedProject: (projectId: string) => void;
  onCreateNewProject: () => void;
  loading: boolean;
  error: string | null;
  analysis: AnalyzeResponse | null;
  clarificationStats: ClarificationStats | null;
  readinessInsights: ReadinessInsights;
  activeSubTab: AnalysisSubTab;
  onChangeSubTab: (tab: AnalysisSubTab) => void;
  selectedFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  commentsByFinding: Record<string, RequirementComment[]>;
  onAddComment: (findingId: string, text: string) => void;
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
  recommendations: FeatureRecommendationItem[];
  missingDependencies: FeatureDependencyAlert[];
  onGoToFeatureLibrary: () => void;
  onOpenQuestionsStudio?: () => void;
  onOpenClientReview?: () => void;
  onOpenScopeCompare?: () => void;
}

interface DependencyPreview {
  id: string;
  targetFindingId: string | null;
  sourceLabel: string;
  relation: 'depends on' | 'sub-requirement of' | 'requires feature';
  targetLabel: string;
}

export function RequirementAnalysisView({
  activeProjectId,
  projectName,
  savedProjects,
  onSelectSavedProject,
  onCreateNewProject,
  loading,
  error,
  analysis,
  clarificationStats,
  readinessInsights,
  activeSubTab,
  onChangeSubTab,
  selectedFindingId,
  onSelectFinding,
  commentsByFinding,
  onAddComment,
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
  recommendations,
  missingDependencies,
  onGoToFeatureLibrary,
  onOpenQuestionsStudio,
  onOpenClientReview,
  onOpenScopeCompare,
}: RequirementAnalysisViewProps) {
  const [showFullSource, setShowFullSource] = useState(false);
  const [showAllConfirmed, setShowAllConfirmed] = useState(false);
  const [showAllUnclear, setShowAllUnclear] = useState(false);
  const [showAllMissing, setShowAllMissing] = useState(false);

  const confirmedFindings = useMemo(
    () => (analysis ? analysis.findings.filter((f) => f.status === 'confirmed') : []),
    [analysis],
  );
  const unclearFindings = useMemo(
    () => (analysis ? analysis.findings.filter((f) => f.status === 'unclear') : []),
    [analysis],
  );
  const missingFindings = useMemo(
    () => (analysis ? analysis.findings.filter((f) => f.status === 'missing') : []),
    [analysis],
  );

  // Extract real requirement dependencies (explicit depends_on, hierarchy parent_id, and missing catalog links)
  const dependencyPreviews = useMemo<DependencyPreview[]>(() => {
    if (!analysis) return [];
    const byId = new Map(analysis.findings.map((f) => [f.id, f]));
    const items: DependencyPreview[] = [];
    const seen = new Set<string>();

    analysis.findings.forEach((f) => {
      (f.depends_on ?? []).forEach((depId) => {
        const dep = byId.get(depId);
        if (!dep) return;
        const key = `dep:${f.id}->${dep.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          items.push({
            id: key,
            targetFindingId: f.id,
            sourceLabel: f.title,
            relation: 'depends on',
            targetLabel: dep.title,
          });
        }
      });

      if (f.parent_id && byId.has(f.parent_id)) {
        const parent = byId.get(f.parent_id)!;
        const key = `par:${f.id}->${parent.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          items.push({
            id: key,
            targetFindingId: f.id,
            sourceLabel: f.title,
            relation: 'sub-requirement of',
            targetLabel: parent.title,
          });
        }
      }
    });

    missingDependencies.forEach((alert) => {
      const key = `feat:${alert.required_by_id}->${alert.feature_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        items.push({
          id: key,
          targetFindingId: null,
          sourceLabel: alert.required_by_name,
          relation: 'requires feature',
          targetLabel: alert.feature_name,
        });
      }
    });

    return items;
  }, [analysis, missingDependencies]);

  // Combine suggested missing features & contextual next-level recommendations without duplicates
  const recommendedFeatureCards = useMemo(() => {
    const merged: Array<{
      id: string;
      name: string;
      reason: string;
      priority: string;
    }> = [];
    const seen = new Set<string>();

    recommendations.forEach((rec) => {
      if (seen.has(rec.feature_id)) return;
      seen.add(rec.feature_id);
      merged.push({
        id: rec.feature_id,
        name: rec.feature_name,
        reason: rec.reason || `Recommended based on ${rec.source_feature_name}`,
        priority: rec.priority,
      });
    });

    suggestedFeatures.forEach((feat) => {
      if (seen.has(feat.id)) return;
      seen.add(feat.id);
      merged.push({
        id: feat.id,
        name: feat.name,
        reason: feat.why_useful || feat.description,
        priority: feat.priority,
      });
    });

    return merged;
  }, [recommendations, suggestedFeatures]);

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

  const handleInspectDependency = (targetFindingId: string | null) => {
    if (targetFindingId) {
      onSelectFinding(targetFindingId);
    }
    onChangeSubTab('requirements');
  };

  const activeTitle =
    projectName.trim() ||
    analysis?.discovery?.archetype_label ||
    analysis?.brief.project_type_label ||
    'Requirement Analysis Workspace';

  const currentSelectorValue =
    activeProjectId && savedProjects.some((p) => p.id === activeProjectId)
      ? activeProjectId
      : savedProjects[0]?.id ?? '';

  return (
    <div className="space-y-5">
      {/* Results Workspace Header & Saved Project Switcher */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold tracking-tight text-[#181826] sm:text-xl">
                {activeTitle}
              </h2>
              {analysis && (
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                    analysis.meta.mode === 'llm+rules'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {analysis.meta.notice}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              Review confirmed requirements, unclear wording, missing details, dependencies, and suggested features.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <div className="min-w-[230px]">
              <label
                htmlFor="analysis-project-selector"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#475569]"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
                Created Projects ({savedProjects.length})
              </label>
              <select
                id="analysis-project-selector"
                aria-label="Select previously created project"
                value={currentSelectorValue}
                disabled={savedProjects.length === 0 || loading}
                onChange={(e) => {
                  if (e.target.value) {
                    onSelectSavedProject(e.target.value);
                  }
                }}
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs font-medium text-[#181826] focus:border-[#6D4AFF] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savedProjects.length === 0 ? (
                  <option value="">No created projects yet</option>
                ) : (
                  savedProjects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name} · {proj.confirmedCount} Confirmed / {proj.unclearCount} Unclear /{' '}
                      {proj.missingCount} Missing
                    </option>
                  ))
                )}
              </select>
            </div>

            <button
              type="button"
              onClick={onCreateNewProject}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5B39E6]"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              New Project
            </button>
          </div>
        </div>

        {/* Read-Only Source Request Banner (zero editable input box) */}
        {analysis && (
          <div className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#475569]">
                <Quote className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
                Client Request
              </span>
              {analysis.request_text.length > 220 && (
                <button
                  type="button"
                  onClick={() => setShowFullSource((v) => !v)}
                  className="text-[11px] font-semibold text-[#6D4AFF] hover:underline"
                >
                  {showFullSource ? 'Show compact' : 'Show full message'}
                </button>
              )}
            </div>
            <p
              className={`mt-1.5 text-xs leading-relaxed text-[#181826] ${
                !showFullSource && analysis.request_text.length > 220 ? 'line-clamp-2' : ''
              }`}
            >
              &ldquo;{analysis.request_text}&rdquo;
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Empty State when no project has been analysed or selected */}
      {!analysis && !loading && (
        <section className="rounded-xl border border-dashed border-[#DDD6FE] bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
            <Sparkles className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-[#181826]">
            No analysis results loaded yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#475569]">
            Create a project and paste your client&apos;s request to view analysed requirements, dependencies, and suggested features.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onCreateNewProject}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5B39E6]"
            >
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />
              Create New Project
            </button>
          </div>

          {savedProjects.length > 0 && (
            <div className="mx-auto mt-6 max-w-2xl border-t border-[#E5E7EB] pt-5 text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                Recently Created Projects
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {savedProjects.slice(0, 4).map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onSelectSavedProject(proj.id)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-left text-xs transition hover:border-[#6D4AFF] hover:bg-[#F3F0FF]/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#181826]">{proj.name}</p>
                      <p className="text-[11px] text-[#475569]">
                        {proj.archetypeLabel} · {proj.confirmedCount} Confirmed · {proj.missingCount} Missing
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#6D4AFF]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Loading analysis results">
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

      {/* Dedicated Analysis Results Display */}
      {analysis && !loading && (
        <div className="space-y-5">
          {/* Top Intelligence Row: Project Type, Requirement Dependencies, Recommended Missing Features */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Project Type Identification */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                  Project Type
                </p>
                <h3 className="mt-1 font-display text-base font-bold text-[#181826]">
                  {analysis.discovery?.archetype_label || analysis.brief.project_type_label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                  {analysis.project_type_reason}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E5E7EB] pt-3 text-xs">
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.confirmed} Confirmed
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                  {analysis.counts.unclear} Unclear
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {analysis.counts.missing} Missing
                </span>
              </div>
            </div>

            {/* Requirement Dependencies Overview */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                    <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
                    Requirement Dependencies
                  </p>
                  <span className="shrink-0 whitespace-nowrap rounded bg-[#F3F0FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#4E31D4]">
                    {dependencyPreviews.length} links
                  </span>
                </div>
                {dependencyPreviews.length === 0 ? (
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    All {analysis.findings.length} findings connect to the root project specification. Open the Dependency Graph to add or inspect custom links.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-1.5">
                    {dependencyPreviews.slice(0, 3).map((dep) => (
                      <li key={dep.id}>
                        <button
                          type="button"
                          onClick={() => handleInspectDependency(dep.targetFindingId)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1.5 text-left text-xs transition hover:border-[#6D4AFF]"
                        >
                          <span className="min-w-0 truncate text-[#181826]">
                            <strong className="font-semibold">{dep.sourceLabel}</strong>{' '}
                            <span className="text-[#475569]">{dep.relation}</span>{' '}
                            <strong className="font-semibold text-[#4E31D4]">{dep.targetLabel}</strong>
                          </span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-[#475569]" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  onClick={() => onChangeSubTab('requirements')}
                  className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#6D4AFF] hover:underline"
                >
                  Open Graph →
                </button>
              </div>
            </div>

            {/* Recommended Missing Features */}
            <div className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D4AFF]">
                    Recommended Missing Features
                  </p>
                  <span className="shrink-0 whitespace-nowrap rounded bg-[#F3F0FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#4E31D4]">
                    {recommendedFeatureCards.length} suggested
                  </span>
                </div>
                {(analysis.discovery?.detected_feature_ids || []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(analysis.discovery?.detected_feature_ids || []).slice(0, 3).map((fid) => (
                      <span
                        key={fid}
                        className="rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4E31D4]"
                      >
                        ✓ {featureNameById[fid] || fid}
                      </span>
                    ))}
                  </div>
                )}
                {recommendedFeatureCards.length === 0 ? (
                  <p className="mt-2 text-xs text-[#475569]">
                    No additional uncaptured features suggested. Open Feature Library to customise optional capabilities.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {recommendedFeatureCards.slice(0, 3).map((feat) => (
                      <li
                        key={feat.id}
                        className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[#181826]">
                            + {feat.name}
                          </span>
                          <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold capitalize text-[#4E31D4]">
                            {feat.priority}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[#475569]">{feat.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#E5E7EB] pt-3">
                <button
                  type="button"
                  onClick={onGoToFeatureLibrary}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#5B39E6]"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Explore Feature Library
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* 3-Column Evidence-Linked Breakdown: Confirmed, Unclear, Missing */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Confirmed Requirements + Evidence Explanations */}
            <section
              aria-label="Confirmed Requirements"
              className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-white p-4 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirmed Requirements ({confirmedFindings.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('evidence')}
                    className="text-xs font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Inspect evidence →
                  </button>
                </div>

                {confirmedFindings.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3 text-xs text-[#475569]">
                    No unambiguous confirmed requirement phrases verified yet. Review Unclear and Missing items below.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {(showAllConfirmed ? confirmedFindings : confirmedFindings.slice(0, 4)).map(
                      (f) => (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => handleInspectFinding(f.id)}
                            className="w-full rounded-lg border border-emerald-100 bg-emerald-50/40 p-2.5 text-left text-xs transition hover:border-emerald-300"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#181826]">{f.title}</span>
                              {f.evidence?.verified_by_code && (
                                <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  Verified
                                </span>
                              )}
                            </div>
                            {(f.evidence?.phrase || f.source_phrase) && (
                              <p className="mt-1 text-[11px] font-medium text-emerald-800">
                                Quote: &ldquo;{f.evidence?.phrase || f.source_phrase}&rdquo;
                              </p>
                            )}
                            <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                              {f.explanation}
                            </p>
                          </button>
                        </li>
                      ),
                    )}
                  </ul>
                )}
              </div>

              {confirmedFindings.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllConfirmed((v) => !v)}
                  className="mt-2.5 text-left text-[11px] font-semibold text-[#6D4AFF] hover:underline"
                >
                  {showAllConfirmed
                    ? 'Show fewer'
                    : `Show all ${confirmedFindings.length} confirmed requirements`}
                </button>
              )}
            </section>

            {/* Unclear Requirements + Ambiguity Explanations */}
            <section
              aria-label="Unclear Requirements"
              className="flex flex-col justify-between rounded-xl border border-amber-200/80 bg-white p-4 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    Unclear Requirements ({unclearFindings.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('questions')}
                    className="text-xs font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Clarify →
                  </button>
                </div>

                {unclearFindings.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3 text-xs text-[#475569]">
                    No ambiguous phrases flagged in the client request.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {(showAllUnclear ? unclearFindings : unclearFindings.slice(0, 4)).map((f) => (
                      <li key={f.id}>
                        <button
                          type="button"
                          onClick={() => handleInspectFinding(f.id)}
                          className="w-full rounded-lg border border-amber-100 bg-amber-50/45 p-2.5 text-left text-xs transition hover:border-amber-300"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#181826]">{f.title}</span>
                            {f.vague_terms_detected.length > 0 && (
                              <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                {f.vague_terms_detected[0]}
                              </span>
                            )}
                          </div>
                          {(f.evidence?.phrase || f.source_phrase) && (
                            <p className="mt-1 text-[11px] font-medium text-amber-900">
                              Quote: &ldquo;{f.evidence?.phrase || f.source_phrase}&rdquo;
                            </p>
                          )}
                          <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                            {f.explanation}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {unclearFindings.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllUnclear((v) => !v)}
                  className="mt-2.5 text-left text-[11px] font-semibold text-[#6D4AFF] hover:underline"
                >
                  {showAllUnclear
                    ? 'Show fewer'
                    : `Show all ${unclearFindings.length} unclear requirements`}
                </button>
              )}
            </section>

            {/* Missing Requirements + Decision Explanations */}
            <section
              aria-label="Missing Requirements"
              className="flex flex-col justify-between rounded-xl border border-rose-200/80 bg-white p-4 shadow-card"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Missing Requirements ({missingFindings.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('questions')}
                    className="text-xs font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Answer questions →
                  </button>
                </div>

                {missingFindings.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3 text-xs text-[#475569]">
                    All project-type checklist decisions are accounted for.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2">
                    {(showAllMissing ? missingFindings : missingFindings.slice(0, 4)).map((f) => (
                      <li
                        key={f.id}
                        className="rounded-lg border border-rose-100 bg-rose-50/35 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#181826]">{f.title}</span>
                          <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                            Not specified
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                          {f.why_needed || f.explanation}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {missingFindings.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllMissing((v) => !v)}
                  className="mt-2.5 text-left text-[11px] font-semibold text-[#6D4AFF] hover:underline"
                >
                  {showAllMissing
                    ? 'Show fewer'
                    : `Show all ${missingFindings.length} missing requirements`}
                </button>
              )}
            </section>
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
