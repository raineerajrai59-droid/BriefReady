import { useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Layers,
  Loader2,
  Plus,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AnalyzeResponse,
  BriefSection,
  CompletenessScore,
  CustomFeatureItem,
  FeatureCatalogItem,
  FeatureRecommendationItem,
  ProjectBrief,
  ScopeEstimation,
} from '../../types/analysis';
import { PriorityBadge } from '../../components/StatusBadge';
import { CompletenessScoreCard } from './CompletenessScoreCard';
import {
  CATEGORY_THEMES,
  categorizeFeatureForSidebar,
  getArchetypeVisual,
} from './categoryMapping';

interface ProjectSummaryViewProps {
  projectName: string;
  onChangeProjectName: (name: string) => void;
  projectDescription: string;
  onChangeProjectDescription: (desc: string) => void;
  archetypeLabel: string;
  analysis: AnalyzeResponse | null;
  selectedFeatureIds: string[];
  customFeatures: CustomFeatureItem[];
  featureById: Record<string, FeatureCatalogItem>;
  recommendations: FeatureRecommendationItem[];
  completeness: CompletenessScore | null;
  scopeEstimation: ScopeEstimation | null;
  dayRateUsd: number;
  onChangeDayRateUsd: (rate: number) => void;
  report: ProjectBrief | null;
  reportLoading: boolean;
  reportError: string | null;
  pdfExporting: boolean;
  onEditRequirements: () => void;
  onAnswerMissingQuestion: () => void;
  onAddFeatures: () => void;
  onToggleFeature: (featureId: string) => void;
  onSaveProject: () => void;
  onGenerateReport: () => Promise<void>;
  onUpdateReportSection: (
    sectionKey: string,
    nextItems: string[],
    nextSummary: string,
  ) => void;
  onExportPdf: () => Promise<void>;
}

const SECTION_TAG_LABELS: Record<BriefSection['status_tag'], { label: string; style: string }> = {
  confirmed_only: {
    label: 'Confirmed / Selected',
    style: 'bg-[#E7F6ED] text-[#399B70]',
  },
  to_be_clarified: {
    label: 'To Be Clarified',
    style: 'bg-[#FFF2E2] text-[#C87922]',
  },
  to_be_confirmed: {
    label: 'To Be Confirmed',
    style: 'bg-[#FCEBF3] text-[#C24D81]',
  },
  mixed: {
    label: 'Mixed',
    style: 'bg-[#EAF0FF] text-[#4F6BED]',
  },
};

function formatReportAsMarkdown(
  report: ProjectBrief,
  scopeEstimation: ScopeEstimation | null,
): string {
  const lines: string[] = [
    `# ${report.project_type_label} — Requirement Report`,
    `> ${report.banner}`,
    '',
  ];
  if (scopeEstimation) {
    lines.push(
      `## Indicative Estimation Summary`,
      `- Selected Features: ${scopeEstimation.selected_count}`,
      `- Complexity Tier: ${scopeEstimation.complexity_tier}`,
      `- Estimated Effort: ${scopeEstimation.estimated_days_range}`,
      `- Estimated Timeline: ${scopeEstimation.estimated_timeline}`,
      `- Indicative Range: ${scopeEstimation.indicative_estimate_usd}`,
      '',
    );
  }
  report.sections.forEach((sec, idx) => {
    lines.push(`## ${idx + 1}. ${sec.title}`);
    if (sec.summary) lines.push(sec.summary);
    sec.items.forEach((item) => lines.push(`- ${item}`));
    lines.push('');
  });
  return lines.join('\n');
}

export function ProjectSummaryView({
  projectName,
  onChangeProjectName,
  projectDescription,
  onChangeProjectDescription,
  archetypeLabel,
  analysis,
  selectedFeatureIds,
  customFeatures,
  featureById,
  recommendations,
  completeness,
  scopeEstimation,
  dayRateUsd,
  onChangeDayRateUsd,
  report,
  reportLoading,
  reportError,
  pdfExporting,
  onEditRequirements,
  onAnswerMissingQuestion,
  onAddFeatures,
  onToggleFeature,
  onSaveProject,
  onGenerateReport,
  onUpdateReportSection,
  onExportPdf,
}: ProjectSummaryViewProps) {
  const [editingMeta, setEditingMeta] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState('');
  const [editItemsText, setEditItemsText] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  const missingFindings = analysis
    ? analysis.findings.filter((f) => f.status === 'missing')
    : [];

  const questionById = new Map(
    (analysis?.questions ?? []).map((q) => [q.id, q]),
  );

  const archVisual = getArchetypeVisual(
    analysis?.discovery?.archetype_id || archetypeLabel.toLowerCase(),
  );
  const ArchIcon = archVisual.icon;

  const handleCopyShareable = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(formatReportAsMarkdown(report, scopeEstimation));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 1800);
  };

  const handleDownloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Pastel KPI Banner */}
      <section className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
        <div className="rounded-2xl border border-[#4F6BED]/15 bg-gradient-to-r from-[#EAF0FF]/90 via-[#F1EBFF]/75 to-[#E4F7F3]/80 p-5">
          <div className="flex flex-col gap-4">
            <div className="min-w-0 flex-1">
              {editingMeta ? (
                <div className="max-w-xl space-y-2.5">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#20243A]">Project Name</span>
                    <input
                      type="text"
                      value={projectName}
                      onChange={(e) => onChangeProjectName(e.target.value)}
                      placeholder={archetypeLabel}
                      className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#20243A]">Project Description</span>
                    <textarea
                      rows={2}
                      value={projectDescription}
                      onChange={(e) => onChangeProjectDescription(e.target.value)}
                      placeholder="Concise summary of project objective..."
                      className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-xs text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditingMeta(false)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#4F6BED] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Done Editing
                  </button>
                </div>
              ) : (
                <div className="flex items-start gap-3.5">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm ${archVisual.iconText}`}
                  >
                    <ArchIcon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#4F6BED] shadow-sm">
                        {archetypeLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingMeta(true)}
                        className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2.5 py-0.5 text-xs font-medium text-[#73798C] hover:bg-white hover:text-[#4F6BED]"
                      >
                        <Edit3 className="h-3 w-3" aria-hidden="true" />
                        Edit details
                      </button>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-[#20243A]">
                      {projectName || `${archetypeLabel} Specification`}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                      {projectDescription ||
                        analysis?.discovery?.client_objective ||
                        analysis?.request_text ||
                        'Configure features and analyse client messages to compile your verified project specification.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onEditRequirements}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#20243A] shadow-sm transition hover:text-[#4F6BED]"
              >
                <Edit3 className="h-3.5 w-3.5 text-[#E99A42]" aria-hidden="true" />
                Edit Requirements
              </button>
              <button
                type="button"
                onClick={onAddFeatures}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#20243A] shadow-sm transition hover:text-[#8064D8]"
              >
                <Layers className="h-3.5 w-3.5 text-[#8064D8]" aria-hidden="true" />
                Add Features
              </button>
              <button
                type="button"
                onClick={onSaveProject}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E4F7F3] px-3 py-2 text-xs font-semibold text-[#159D91] shadow-sm transition hover:bg-[#159D91] hover:text-white"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                Save Project
              </button>
              <button
                type="button"
                onClick={() => void onGenerateReport()}
                disabled={reportLoading || !analysis}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] disabled:opacity-50"
              >
                {reportLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Generate Report
              </button>
              <button
                type="button"
                onClick={() => void onExportPdf()}
                disabled={pdfExporting || (!analysis && !report)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#8064D8] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#6E52C5] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {pdfExporting ? 'Exporting...' : 'Export PDF'}
              </button>
            </div>
          </div>
        </div>

        {/* Colorful Estimation Tiles */}
        {scopeEstimation && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#4F6BED]/20 bg-[#EAF0FF]/65 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4F6BED]">
                Selected Scope
              </p>
              <p className="mt-1 font-display text-lg font-bold text-[#20243A]">
                {scopeEstimation.selected_count} features
              </p>
              <p className="text-[11px] text-[#73798C]">
                {scopeEstimation.mandatory_features.length} required ·{' '}
                {scopeEstimation.recommended_features.length} recommended
              </p>
            </div>
            <div className="rounded-xl border border-[#159D91]/20 bg-[#E4F7F3]/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#159D91]">
                Complexity &amp; Effort
              </p>
              <p className="mt-1 font-display text-lg font-bold text-[#20243A]">
                {scopeEstimation.complexity_tier}
              </p>
              <p className="text-[11px] text-[#73798C]">{scopeEstimation.estimated_days_range}</p>
            </div>
            <div className="rounded-xl border border-[#E99A42]/25 bg-[#FFF2E2]/70 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#C87922]">
                Estimated Timeline
              </p>
              <p className="mt-1 font-display text-lg font-bold text-[#20243A]">
                {scopeEstimation.estimated_timeline}
              </p>
              <p className="text-[11px] text-[#73798C]">Indicative schedule</p>
            </div>
            <div className="rounded-xl border border-[#399B70]/25 bg-[#E7F6ED]/75 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#399B70]">
                  Indicative Budget
                </p>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-[#73798C]">
                  <span>$/d:</span>
                  <input
                    type="number"
                    aria-label="Indicative Day Rate ($/day)"
                    min={50}
                    max={2500}
                    step={25}
                    value={dayRateUsd}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val) && val >= 50 && val <= 2500) {
                        onChangeDayRateUsd(val);
                      }
                    }}
                    className="w-16 rounded-lg border border-[#399B70]/30 bg-white px-1.5 py-0.5 font-mono text-xs font-bold text-[#20243A]"
                  />
                </label>
              </div>
              <p className="mt-1 font-display text-sm font-bold text-[#20243A]">
                {scopeEstimation.indicative_estimate_usd}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Project Completeness */}
      {completeness && <CompletenessScoreCard completeness={completeness} />}

      {/* Interactive Colorful Selected Features Grid */}
      <section className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#20243A]">
              Selected Features ({selectedFeatureIds.length + customFeatures.length})
            </h3>
            <p className="text-xs text-[#73798C]">
              Color-coded capabilities included in this client specification.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddFeatures}
            className="rounded-xl bg-[#EAF0FF] px-3.5 py-1.5 text-xs font-semibold text-[#4F6BED] hover:bg-[#4F6BED] hover:text-white"
          >
            + Modify selection
          </button>
        </div>

        {selectedFeatureIds.length === 0 && customFeatures.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#EAECF2] bg-[#F6F7FB] px-5 py-6 text-center text-xs text-[#73798C]">
            No features selected yet. Open Feature Library to pick capabilities.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {selectedFeatureIds.map((fid) => {
              const f = featureById[fid];
              const sidebarCat = f ? categorizeFeatureForSidebar(f) : 'Other Features';
              const theme = CATEGORY_THEMES[sidebarCat];
              const CatIcon = theme.icon;

              return (
                <div
                  key={fid}
                  className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 ${theme.cardBg}`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ${theme.iconText}`}
                    >
                      <CatIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#20243A]">
                        {f?.name || fid}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#73798C]">
                        {sidebarCat} · {f ? `~${f.effort_days}d` : 'Standard'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFeature(fid)}
                    aria-label={`Remove ${f?.name || fid}`}
                    className="rounded-lg bg-white/80 p-1 text-[#73798C] hover:bg-[#FCEBF3] hover:text-[#C24D81]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            {customFeatures.map((cf) => (
              <div
                key={cf.id}
                className="flex items-start justify-between gap-2.5 rounded-xl border border-[#8064D8]/30 bg-[#F1EBFF]/75 p-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#8064D8] shadow-sm">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#20243A]">{cf.name}</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#8064D8]">
                      Custom · {cf.category}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Missing Requirements & Recommended Next-Level Features */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E99A42]/25 bg-[#FFF2E2]/55 p-5 shadow-card">
          <div className="flex items-center justify-between pb-3">
            <h3 className="font-display text-sm font-bold text-[#20243A]">
              Missing Requirements ({missingFindings.length})
            </h3>
            {missingFindings.length > 0 && (
              <button
                type="button"
                onClick={onAnswerMissingQuestion}
                className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#C87922] shadow-sm hover:bg-[#E99A42] hover:text-white"
              >
                Clarify in Questions
              </button>
            )}
          </div>
          {missingFindings.length === 0 ? (
            <p className="text-xs text-[#73798C]">No missing checklist decisions detected.</p>
          ) : (
            <div className="space-y-2">
              {missingFindings.map((f) => {
                const q = f.question_id ? questionById.get(f.question_id) : undefined;
                const answered = q?.answer_status === 'answered';
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs shadow-sm"
                  >
                    <span className="truncate font-semibold text-[#20243A]">{f.title}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={f.priority} />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          answered
                            ? 'bg-[#E7F6ED] text-[#399B70]'
                            : 'bg-[#FCEBF3] text-[#C24D81]'
                        }`}
                      >
                        {answered ? 'Clarified' : 'Pending'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#8064D8]/25 bg-[#F1EBFF]/65 p-5 shadow-card">
          <div className="pb-3">
            <h3 className="font-display text-sm font-bold text-[#20243A]">
              Recommended Next-Level Features ({recommendations.length})
            </h3>
          </div>
          {recommendations.length === 0 ? (
            <p className="text-xs text-[#73798C]">
              All immediate next-level recommendations have been addressed.
            </p>
          ) : (
            <div className="space-y-2">
              {recommendations.slice(0, 5).map((rec) => (
                <div
                  key={rec.feature_id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 text-xs shadow-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#20243A]">{rec.feature_name}</p>
                    <p className="truncate text-[11px] text-[#73798C]">
                      {rec.source_feature_name} · {rec.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFeature(rec.feature_id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F1EBFF] px-2.5 py-1 text-[11px] font-semibold text-[#8064D8] hover:bg-[#8064D8] hover:text-white"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Add
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Technical Architecture Specification */}
      {scopeEstimation && (
        <section className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
          <h3 className="font-display text-base font-bold text-[#20243A]">
            Technical Requirements &amp; Stack Blueprint
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
            <TechBlock title="Suggested Tech Stack" items={scopeEstimation.suggested_tech_stack} tone="bg-[#EAF0FF]/55 border-[#4F6BED]/20" titleClr="text-[#4F6BED]" />
            <TechBlock title="Frontend Requirements" items={scopeEstimation.frontend_requirements} tone="bg-[#F1EBFF]/55 border-[#8064D8]/20" titleClr="text-[#8064D8]" />
            <TechBlock title="Backend & Database" items={[...scopeEstimation.backend_requirements, ...scopeEstimation.database_requirements]} tone="bg-[#E4F7F3]/55 border-[#159D91]/20" titleClr="text-[#159D91]" />
            <TechBlock title="API Endpoints" items={scopeEstimation.api_requirements} tone="bg-[#FFF2E2]/55 border-[#E99A42]/20" titleClr="text-[#C87922]" />
            <TechBlock
              title="Third-Party Integrations"
              items={
                scopeEstimation.third_party_integrations.length > 0
                  ? scopeEstimation.third_party_integrations
                  : ['None required unless selected']
              }
              tone="bg-[#FCEBF3]/55 border-[#D96B9B]/20"
              titleClr="text-[#C24D81]"
            />
            <TechBlock
              title="Security Requirements"
              items={scopeEstimation.security_requirements}
              tone="bg-[#E7F6ED]/55 border-[#399B70]/20"
              titleClr="text-[#399B70]"
              icon
            />
          </div>
        </section>
      )}

      {/* 19-Section Client Requirement Report */}
      <section className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF0FF] text-[#4F6BED]">
              <FileText className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-[#20243A]">
                Client Final Requirement Report (19 Sections)
              </h3>
              <p className="text-xs text-[#73798C]">
                Editable specification combining confirmed quotes, selected features, clarifications, and technical architecture.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onGenerateReport()}
            disabled={reportLoading || !analysis}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3F59D4] disabled:opacity-50"
          >
            {reportLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {report ? 'Regenerate 19-Section Report' : 'Generate 19-Section Report'}
          </button>
        </div>

        {reportError && (
          <p className="mt-3 rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] px-3 py-2 text-xs text-[#C24D81]">
            {reportError}
          </p>
        )}

        {report ? (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E99A42]/30 bg-[#FFF2E2]/70 px-3.5 py-2.5 text-xs">
              <span className="font-bold text-[#C87922]">{report.banner}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyShareable}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4F6BED] shadow-sm hover:bg-[#EAF0FF]"
                >
                  {copiedSummary ? (
                    <Check className="h-3 w-3 text-[#399B70]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                  {copiedSummary ? 'Copied Summary' : 'Copy Summary'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadFile(
                      'briefready-requirement-report.md',
                      formatReportAsMarkdown(report, scopeEstimation),
                      'text/markdown;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#20243A] shadow-sm hover:bg-[#F6F7FB]"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  Download .md
                </button>
                <button
                  type="button"
                  onClick={() => void onExportPdf()}
                  disabled={pdfExporting}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#8064D8] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-[#6E52C5] disabled:opacity-50"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  {pdfExporting ? 'Exporting PDF...' : 'Export PDF'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {report.sections.map((sec, idx) => {
                const tag = SECTION_TAG_LABELS[sec.status_tag] ?? SECTION_TAG_LABELS.mixed;
                const isEditing = editingKey === sec.key;

                return (
                  <div
                    key={sec.key}
                    className="rounded-xl border border-[#EAECF2] bg-[#F6F7FB]/70 p-4 transition hover:border-[#4F6BED]/35"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-xs font-bold text-[#20243A]">
                        {idx + 1}. {sec.title}
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${tag.style}`}>
                          {tag.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingKey(null);
                            } else {
                              setEditingKey(sec.key);
                              setEditSummary(sec.summary);
                              setEditItemsText(sec.items.join('\n'));
                            }
                          }}
                          aria-label={`Edit section ${sec.title}`}
                          className="rounded-lg bg-white p-1 text-[#73798C] shadow-sm hover:text-[#4F6BED]"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-2.5 space-y-2">
                        <input
                          type="text"
                          value={editSummary}
                          onChange={(e) => setEditSummary(e.target.value)}
                          placeholder="Section summary..."
                          className="w-full rounded-xl border border-[#EAECF2] bg-white px-2.5 py-1.5 text-xs text-[#20243A]"
                        />
                        <textarea
                          rows={4}
                          value={editItemsText}
                          onChange={(e) => setEditItemsText(e.target.value)}
                          className="w-full rounded-xl border border-[#EAECF2] bg-white px-2.5 py-1.5 text-xs text-[#20243A]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="rounded-lg border border-[#EAECF2] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#73798C]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const cleaned = editItemsText
                                .split('\n')
                                .map((l) => l.trim())
                                .filter(Boolean);
                              onUpdateReportSection(sec.key, cleaned, editSummary.trim());
                              setEditingKey(null);
                            }}
                            className="rounded-lg bg-[#4F6BED] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 text-xs text-[#20243A]">
                        {sec.summary && <p className="mb-1 text-[#73798C]">{sec.summary}</p>}
                        <ul className="list-disc space-y-1 pl-4">
                          {sec.items.map((item, i) => (
                            <li key={`${sec.key}-${i}`}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-[#73798C]">
            Click <strong>Generate Report</strong> above to assemble all 19 sections into an interactive, PDF-exportable client specification.
          </p>
        )}
      </section>
    </div>
  );
}

function TechBlock({
  title,
  items,
  tone,
  titleClr,
  icon = false,
}: {
  title: string;
  items: string[];
  tone: string;
  titleClr: string;
  icon?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-3.5 ${tone}`}>
      <p className={`inline-flex items-center gap-1.5 font-bold ${titleClr}`}>
        {icon && <Shield className="h-3.5 w-3.5" aria-hidden="true" />}
        {title}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-[#20243A]">
        {items.slice(0, 5).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
