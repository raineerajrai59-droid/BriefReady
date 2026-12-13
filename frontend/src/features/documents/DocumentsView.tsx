import { useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Layers,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  AnalyzeResponse,
  BriefSection,
  CompletenessScore,
  CustomFeatureItem,
  DocumentRecord,
  FeatureCatalogItem,
  FeatureRecommendationItem,
  ProjectBrief,
  ProjectVersionRecord,
  ScopeEstimation,
} from '../../types/analysis';
import { formatBriefAsText } from '../../utils/briefSync';
import { CompletenessScoreCard } from '../discovery/CompletenessScoreCard';

interface DocumentsViewProps {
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
  documents: DocumentRecord[];
  activeProjectVersions: ProjectVersionRecord[];
  onEditRequirements: () => void;
  onAnswerMissingQuestion: () => void;
  onAddFeatures: () => void;
  onToggleFeature: (featureId: string) => void;
  onSaveProject: (versionLabel?: string) => Promise<void>;
  onSaveDocumentVersion: (brief: ProjectBrief, label: string) => void;
  onGenerateReport: () => Promise<void>;
  onUpdateReportSection: (sectionKey: string, nextItems: string[], nextSummary: string) => void;
  onEditBriefSection: (sectionKey: string, nextItems: string[]) => void;
  onExportPdf: (overrideBrief?: ProjectBrief) => Promise<void>;
}

const SECTION_TAG_LABELS: Record<BriefSection['status_tag'], { label: string; style: string }> = {
  confirmed_only: { label: 'Confirmed', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  to_be_clarified: { label: 'To Be Clarified', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  to_be_confirmed: { label: 'To Be Confirmed', style: 'bg-rose-50 text-rose-700 border-rose-200' },
  mixed: { label: 'Mixed', style: 'bg-[#F3F0FF] text-[#6D4AFF] border-[#DDD6FE]' },
};

function formatMarkdownDoc(brief: ProjectBrief, scopeEstimation: ScopeEstimation | null): string {
  const lines = [`# ${brief.project_type_label} — Specification`, `> ${brief.banner}`, ''];
  if (scopeEstimation) {
    lines.push(
      '## Scope & Effort Estimate (Indicative)',
      `- Selected Features: ${scopeEstimation.selected_count}`,
      `- Complexity: ${scopeEstimation.complexity_tier}`,
      `- Estimated Effort: ${scopeEstimation.estimated_days_range}`,
      `- Estimated Timeline: ${scopeEstimation.estimated_timeline}`,
      `- Indicative Range: ${scopeEstimation.indicative_estimate_usd}`,
      '',
    );
  }
  brief.sections.forEach((sec, idx) => {
    lines.push(`## ${idx + 1}. ${sec.title}`);
    sec.items.forEach((item) => lines.push(`- ${item}`));
    lines.push('');
  });
  return lines.join('\n');
}

export function DocumentsView({
  projectName,
  onChangeProjectName,
  projectDescription,
  onChangeProjectDescription,
  archetypeLabel,
  analysis,
  selectedFeatureIds,
  customFeatures,
  featureById,
  completeness,
  scopeEstimation,
  dayRateUsd,
  onChangeDayRateUsd,
  report,
  reportLoading,
  reportError,
  pdfExporting,
  documents,
  activeProjectVersions,
  onEditRequirements,
  onAddFeatures,
  onSaveProject,
  onSaveDocumentVersion,
  onGenerateReport,
  onUpdateReportSection,
  onEditBriefSection,
  onExportPdf,
}: DocumentsViewProps) {
  const [activeDocTab, setActiveDocTab] = useState<'brief' | 'report' | 'scope'>('brief');
  const [selectedSavedDocId, setSelectedSavedDocId] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editItemsText, setEditItemsText] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedSavedDoc = documents.find((d) => d.id === selectedSavedDocId) || null;
  const activeBrief: ProjectBrief | null =
    selectedSavedDoc?.brief ??
    (activeDocTab === 'report' ? report : analysis?.brief ?? report);

  const handleCopy = async () => {
    if (!activeBrief) return;
    await navigator.clipboard.writeText(formatBriefAsText(activeBrief));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadMd = () => {
    if (!activeBrief) return;
    const content = formatMarkdownDoc(activeBrief, scopeEstimation);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'briefready-document.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#F3F0FF] px-2.5 py-0.5 text-[11px] font-bold text-[#6D4AFF]">
                {archetypeLabel}
              </span>
              {activeBrief && (
                <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  {activeBrief.banner}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                aria-label="Document project name"
                value={projectName}
                onChange={(e) => onChangeProjectName(e.target.value)}
                placeholder={`${archetypeLabel} Specification`}
                className="w-full max-w-md rounded-lg border border-transparent bg-transparent font-display text-xl font-bold text-[#181826] hover:border-[#E5E7EB] focus:border-[#6D4AFF] focus:bg-[#F8F8FB] focus:px-2 focus:outline-none"
              />
            </div>

            <input
              type="text"
              aria-label="Document project summary"
              value={projectDescription}
              onChange={(e) => onChangeProjectDescription(e.target.value)}
              placeholder="Add project description..."
              className="w-full max-w-2xl rounded-lg border border-transparent bg-transparent text-xs text-[#64748B] hover:border-[#E5E7EB] focus:border-[#6D4AFF] focus:bg-[#F8F8FB] focus:px-2 focus:py-1 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onEditRequirements}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#181826] hover:border-[#6D4AFF]"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
              Edit Requirements
            </button>
            <button
              type="button"
              onClick={onAddFeatures}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#181826] hover:border-[#6D4AFF]"
            >
              <Layers className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
              Add Features ({selectedFeatureIds.length + customFeatures.length})
            </button>
            <button
              type="button"
              onClick={() => void onSaveProject('Saved document & project')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F3F0FF] px-3 py-1.5 text-xs font-semibold text-[#6D4AFF] hover:bg-[#6D4AFF] hover:text-white"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Save Project
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveDocTab('report');
                setSelectedSavedDocId(null);
                void onGenerateReport();
              }}
              disabled={reportLoading || !analysis}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5B39E6] disabled:opacity-50"
            >
              {reportLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generate Report
            </button>
            <button
              type="button"
              onClick={() => void onExportPdf(activeBrief ?? undefined)}
              disabled={pdfExporting || !activeBrief}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#181826] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2E2E42] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {pdfExporting ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* Sub-navigation */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['brief', 'Project Brief Document'],
                ['report', '19-Section Report'],
                ['scope', 'Scope & Technical Blueprint'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedSavedDocId(null);
                  setActiveDocTab(id);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeDocTab === id && !selectedSavedDocId
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-[#F8F8FB] text-[#64748B] hover:text-[#181826]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeBrief && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy()}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181826] hover:border-[#6D4AFF]"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
              <button
                type="button"
                onClick={handleDownloadMd}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181826] hover:border-[#6D4AFF]"
              >
                <Download className="h-3 w-3" />
                Download .md
              </button>
              <button
                type="button"
                onClick={() => onSaveDocumentVersion(activeBrief, 'Manual snapshot')}
                className="inline-flex items-center gap-1 rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2.5 py-1 text-[11px] font-semibold text-[#6D4AFF]"
              >
                Save New Version
              </button>
            </div>
          )}
        </div>
      </section>

      {reportError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {reportError}
        </div>
      )}

      {/* Main 2-Column Document Layout: Left Saved Docs & Versions + Right Formatted Document Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Saved Documents + Version History */}
        <aside className="space-y-4 lg:col-span-4">
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Saved Documents ({documents.length})
            </h3>
            {documents.length === 0 ? (
              <p className="mt-2.5 text-xs text-[#64748B]">
                Analyse a request or generate a report to create structured brief documents.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {documents.map((doc) => {
                  const selected = doc.id === selectedSavedDocId;
                  return (
                    <li key={doc.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedSavedDocId(selected ? null : doc.id)}
                        className={`w-full rounded-lg border p-2.5 text-left text-xs transition ${
                          selected
                            ? 'border-[#6D4AFF] bg-[#F3F0FF]'
                            : 'border-[#E5E7EB] bg-[#F8F8FB]/70 hover:border-[#DDD6FE]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[#181826]">{doc.title}</span>
                          <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#6D4AFF]">
                            v{doc.version}.0
                          </span>
                        </div>
                        <p className="mt-1 flex items-center gap-1 text-[10px] text-[#64748B]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          Updated {new Date(doc.updatedAt).toLocaleString()}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {activeProjectVersions.length > 0 && (
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Cloud Version History ({activeProjectVersions.length})
              </h3>
              <ul className="mt-3 space-y-2 text-xs">
                {activeProjectVersions.map((ver) => (
                  <li key={ver.id} className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#181826]">{ver.label}</span>
                      <span className="font-mono text-[10px] font-bold text-[#6D4AFF]">
                        v{ver.version_number}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{ver.summary}</p>
                    <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                      {new Date(ver.created_at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {completeness && <CompletenessScoreCard completeness={completeness} compact />}
        </aside>

        {/* Right Preview & Scope Workspace */}
        <div className="space-y-5 lg:col-span-8">
          {activeDocTab === 'scope' && !selectedSavedDoc ? (
            <div className="space-y-4">
              {scopeEstimation && (
                <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#181826]">
                        Scope Estimation &amp; Technical Requirements
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        Selected Features ({selectedFeatureIds.length + customFeatures.length}) · Indicative schedule and planning estimates
                      </p>
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-[#64748B]">
                      <span>Day Rate ($/d):</span>
                      <input
                        type="number"
                        aria-label="Indicative Day Rate ($/day)"
                        min={50}
                        max={2500}
                        step={25}
                        value={dayRateUsd}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (!Number.isNaN(v) && v >= 50 && v <= 2500) onChangeDayRateUsd(v);
                        }}
                        className="w-20 rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2 py-1 font-mono text-xs font-bold text-[#181826]"
                      />
                    </label>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#64748B]">Selected Scope</p>
                      <p className="mt-1 font-display text-base font-bold text-[#181826]">
                        Selected Features ({selectedFeatureIds.length + customFeatures.length})
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#64748B]">Complexity</p>
                      <p className="mt-1 font-display text-base font-bold text-[#181826]">
                        {scopeEstimation.complexity_tier}
                      </p>
                      <p className="text-[11px] text-[#64748B]">{scopeEstimation.estimated_days_range}</p>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#64748B]">Timeline</p>
                      <p className="mt-1 font-display text-base font-bold text-[#181826]">
                        {scopeEstimation.estimated_timeline}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#DDD6FE] bg-[#F3F0FF] p-3">
                      <p className="text-[10px] font-bold uppercase text-[#6D4AFF]">Indicative Range</p>
                      <p className="mt-1 font-display text-sm font-bold text-[#181826]">
                        {scopeEstimation.indicative_estimate_usd}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
                    <div className="rounded-lg border border-[#E5E7EB] p-3">
                      <p className="font-bold text-[#181826]">Selected Capabilities</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {selectedFeatureIds.map((fid) => (
                          <li
                            key={fid}
                            className="rounded-md border border-[#E5E7EB] bg-[#F8F8FB] px-2 py-0.5 text-[11px] font-medium text-[#181826]"
                          >
                            {featureById[fid]?.name || fid}
                          </li>
                        ))}
                        {customFeatures.map((cf) => (
                          <li
                            key={cf.id}
                            className="rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#6D4AFF]"
                          >
                            {cf.name} (Custom)
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-[#E5E7EB] p-3">
                      <p className="font-bold text-[#181826]">Suggested Stack &amp; APIs</p>
                      <p className="mt-2 text-[#475569]">
                        {scopeEstimation.suggested_tech_stack.join(' · ')}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                        {scopeEstimation.api_requirements.slice(0, 4).join(', ')}
                      </p>
                    </div>
                  </div>
                </section>
              )}
            </div>
          ) : activeBrief ? (
            <section className="rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#181826]">
                    {selectedSavedDoc ? selectedSavedDoc.title : `${activeBrief.project_type_label} Specification`}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Verified facts remain separated from unresolved client questions.
                  </p>
                </div>
                {activeDocTab === 'report' && report && !selectedSavedDoc && (
                  <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    19-Section Specification Ready
                  </span>
                )}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeBrief.sections.map((sec, idx) => {
                  const tag = SECTION_TAG_LABELS[sec.status_tag] ?? SECTION_TAG_LABELS.mixed;
                  const isEditing = editingKey === sec.key && !selectedSavedDoc;

                  return (
                    <div
                      key={sec.key}
                      className="rounded-xl border border-[#E5E7EB] bg-[#F8F8FB]/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-2">
                        <h4 className="font-display text-xs font-bold text-[#181826]">
                          {idx + 1}. {sec.title}
                        </h4>
                        <div className="flex items-center gap-1.5">
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${tag.style}`}>
                            {tag.label}
                          </span>
                          {!selectedSavedDoc && (
                            <button
                              type="button"
                              aria-label={`Edit section ${sec.title}`}
                              onClick={() => {
                                if (isEditing) {
                                  setEditingKey(null);
                                } else {
                                  setEditingKey(sec.key);
                                  setEditItemsText(sec.items.join('\n'));
                                }
                              }}
                              className="rounded bg-white p-1 text-[#64748B] shadow-sm hover:text-[#6D4AFF]"
                            >
                              <Edit3 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="mt-2.5 space-y-2">
                          <textarea
                            rows={4}
                            value={editItemsText}
                            onChange={(e) => setEditItemsText(e.target.value)}
                            className="w-full rounded-lg border border-[#E5E7EB] bg-white p-2 text-xs text-[#181826]"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="rounded border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#64748B]"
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
                                if (activeDocTab === 'report' && report) {
                                  onUpdateReportSection(sec.key, cleaned, `${cleaned.length} item(s)`);
                                } else {
                                  onEditBriefSection(sec.key, cleaned);
                                }
                                setEditingKey(null);
                              }}
                              className="rounded bg-[#6D4AFF] px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Save Section
                            </button>
                          </div>
                        </div>
                      ) : (
                        <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-[#181826]">
                          {sec.items.map((item, i) => (
                            <li key={`${sec.key}-${i}`}>{item}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-white px-6 py-12 text-center shadow-card">
              <FileText className="mx-auto h-8 w-8 text-[#6D4AFF]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-sm font-bold text-[#181826]">
                No Document Generated Yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
                Run a requirement analysis first to preview, edit, version, and export structured client briefs and 19-section PDFs.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
