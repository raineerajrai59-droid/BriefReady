import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  FileText,
  GitCompare,
  Layers,
  MinusCircle,
  Pencil,
  PlusCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  AnalyzeResponse,
  CollaborationStateResponse,
  DiffChangeType,
  RequirementDiffItem,
  ScopeCompareResponse,
} from '../../types/analysis';

interface ScopeComparisonViewProps {
  analysis: AnalyzeResponse | null;
  collabState: CollaborationStateResponse | null;
  compareResult: ScopeCompareResponse | null;
  comparingVersions: boolean;
  preselectedBaseId?: string;
  preselectedTargetId?: string;
  onSyncCollab: () => Promise<unknown>;
  onRunCompare: (baseVersionId: string, targetVersionId: string) => Promise<ScopeCompareResponse | null>;
  onExportComparisonPdf: (report: ScopeCompareResponse) => void;
  onGoToAnalysis: () => void;
}

const CHANGE_BADGE: Record<DiffChangeType, { label: string; badgeCls: string; borderCls: string }> = {
  added: {
    label: 'Added',
    badgeCls: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    borderCls: 'border-emerald-200 bg-emerald-50/20',
  },
  removed: {
    label: 'Removed',
    badgeCls: 'border-rose-200 bg-rose-50 text-rose-700',
    borderCls: 'border-rose-200 bg-rose-50/20',
  },
  modified: {
    label: 'Modified',
    badgeCls: 'border-amber-200 bg-amber-50 text-amber-800',
    borderCls: 'border-amber-200 bg-amber-50/20',
  },
  unchanged: {
    label: 'Unchanged',
    badgeCls: 'border-slate-200 bg-slate-100 text-slate-600',
    borderCls: 'border-[#E6E8F0] bg-white',
  },
};

export function ScopeComparisonView({
  analysis,
  collabState,
  compareResult,
  comparingVersions,
  preselectedBaseId,
  preselectedTargetId,
  onSyncCollab,
  onRunCompare,
  onExportComparisonPdf,
  onGoToAnalysis,
}: ScopeComparisonViewProps) {
  const versions = collabState?.versions || [];
  const [baseVersionId, setBaseVersionId] = useState<string>(preselectedBaseId || '');
  const [targetVersionId, setTargetVersionId] = useState<string>(preselectedTargetId || 'current');
  const [activeFilter, setActiveFilter] = useState<'changes' | 'added' | 'removed' | 'modified' | 'unchanged' | 'specs'>('changes');

  useEffect(() => {
    if (preselectedBaseId) setBaseVersionId(preselectedBaseId);
    if (preselectedTargetId) setTargetVersionId(preselectedTargetId);
  }, [preselectedBaseId, preselectedTargetId]);

  useEffect(() => {
    if (!baseVersionId && versions.length > 0) {
      setBaseVersionId(versions[versions.length - 1].id);
    }
    if (!targetVersionId && versions.length > 0) {
      setTargetVersionId(versions[0].id);
    }
  }, [versions, baseVersionId, targetVersionId]);

  const displayedDiffs = useMemo<RequirementDiffItem[]>(() => {
    if (!compareResult) return [];
    if (activeFilter === 'added') return compareResult.added_requirements;
    if (activeFilter === 'removed') return compareResult.removed_requirements;
    if (activeFilter === 'modified') return compareResult.modified_requirements;
    if (activeFilter === 'unchanged') return compareResult.unchanged_requirements;
    return [
      ...compareResult.added_requirements,
      ...compareResult.removed_requirements,
      ...compareResult.modified_requirements,
    ];
  }, [compareResult, activeFilter]);

  if (!analysis) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E8F0] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F1FF] text-[#6D4AFF]">
          <GitCompare className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#1E2235]">No Brief Versions to Compare</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563]">
          Analyse a client request and save at least one baseline version before running scope
          comparison.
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

  const handleDownloadMarkdown = () => {
    if (!compareResult) return;
    const blob = new Blob([compareResult.markdown_report], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briefready-scope-diff-v${compareResult.base_version_number}-v${compareResult.target_version_number}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Selector Bar */}
      <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[#1E2235]">
              Smart Scope Change &amp; Version Comparison
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              Compare any two saved project brief versions (or a saved version against your live
              working draft) to track requirement changes, deliverables, dependencies, and impact.
            </p>
          </div>
          {!collabState && (
            <button
              type="button"
              onClick={() => void onSyncCollab()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5]"
            >
              Initialize Baseline Version
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-3 rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-4 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#4B5563]">
              Baseline (Previous Version)
            </label>
            <select
              value={baseVersionId}
              onChange={(e) => setBaseVersionId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-2 text-xs"
            >
              {versions.length === 0 && <option value="">Save baseline first</option>}
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version_number} — {v.label} {v.is_published ? '(Published)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end justify-center pb-2 text-[#4B5563] sm:col-span-1">
            <ArrowRight className="h-4 w-4" />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#4B5563]">
              Target (Updated Version)
            </label>
            <select
              value={targetVersionId}
              onChange={(e) => setTargetVersionId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-2 text-xs"
            >
              <option value="current">Current Live Working Draft (Unsaved/Latest)</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version_number} — {v.label} {v.is_published ? '(Published)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="button"
              disabled={!baseVersionId || comparingVersions}
              onClick={() => void onRunCompare(baseVersionId, targetVersionId || 'current')}
              className="w-full rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5] disabled:opacity-60"
            >
              {comparingVersions ? 'Comparing...' : 'Run Scope Comparison'}
            </button>
          </div>
        </div>
      </div>

      {compareResult && (
        <>
          {/* Scope Impact Analysis Card */}
          <div className="rounded-xl border border-violet-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-[#E6E8F0] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F4F1FF] px-2.5 py-0.5 text-xs font-semibold text-[#5B35F5]">
                    Impact Level: {compareResult.impact_analysis.impact_level}
                  </span>
                  <span className="rounded-full border border-[#E6E8F0] bg-[#F8F8FB] px-2.5 py-0.5 text-[11px] font-medium text-[#4B5563]">
                    v{compareResult.base_version_number} → v{compareResult.target_version_number}
                  </span>
                  {compareResult.impact_analysis.readiness_delta !== null && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Readiness: {compareResult.impact_analysis.readiness_delta >= 0 ? '+' : ''}
                      {compareResult.impact_analysis.readiness_delta}%
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm font-medium text-[#1E2235]">
                  {compareResult.impact_analysis.executive_summary}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
                >
                  <FileText className="h-3.5 w-3.5" /> Export .MD
                </button>
                <button
                  type="button"
                  onClick={() => onExportComparisonPdf(compareResult)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#6D4AFF] bg-[#F4F1FF] px-3 py-1.5 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
                >
                  <Download className="h-3.5 w-3.5" /> Export PDF Report
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-3.5 text-xs">
                <p className="font-semibold text-[#1E2235]">Complexity &amp; Effort Guidance</p>
                <p className="mt-1 text-[#4B5563]">{compareResult.impact_analysis.complexity_impact}</p>
                <p className="mt-1.5 font-medium text-[#5B35F5]">
                  {compareResult.impact_analysis.approximate_effort_note}
                </p>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Items Requiring Client Re-Approval (
                  {compareResult.impact_analysis.items_requiring_client_approval.length})
                </p>
                {compareResult.impact_analysis.items_requiring_client_approval.length === 0 ? (
                  <p className="mt-1 text-amber-800">
                    No previously approved requirements were modified or removed.
                  </p>
                ) : (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-amber-950">
                    {compareResult.impact_analysis.items_requiring_client_approval.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Filter Pills & Summary Counters */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveFilter('changes')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'changes'
                  ? 'bg-[#6D4AFF] text-white'
                  : 'border border-[#E6E8F0] bg-white text-[#4B5563]'
              }`}
            >
              All Changes (
              {compareResult.counts.added +
                compareResult.counts.removed +
                compareResult.counts.modified}
              )
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('added')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'added'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" /> Added ({compareResult.counts.added})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('removed')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'removed'
                  ? 'bg-rose-600 text-white'
                  : 'border border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <MinusCircle className="h-3.5 w-3.5" /> Removed ({compareResult.counts.removed})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('modified')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'modified'
                  ? 'bg-amber-600 text-white'
                  : 'border border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" /> Modified ({compareResult.counts.modified})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('unchanged')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'unchanged'
                  ? 'bg-slate-700 text-white'
                  : 'border border-slate-200 bg-slate-100 text-slate-600'
              }`}
            >
              Unchanged ({compareResult.counts.unchanged})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('specs')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                activeFilter === 'specs'
                  ? 'bg-[#6D4AFF] text-white'
                  : 'border border-[#E6E8F0] bg-white text-[#4B5563]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Deliverables &amp; Tech Specs
            </button>
          </div>

          {activeFilter === 'specs' ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-[#1E2235]">
                  Changed Deliverables ({compareResult.changed_deliverables.length})
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  {compareResult.changed_deliverables.length === 0 ? (
                    <p className="text-[#4B5563]">No deliverable additions or removals.</p>
                  ) : (
                    compareResult.changed_deliverables.map((d, i) => (
                      <div key={i} className={`rounded-lg border p-3 ${CHANGE_BADGE[d.change_type].borderCls}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1E2235]">{d.name}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              CHANGE_BADGE[d.change_type].badgeCls
                            }`}
                          >
                            {CHANGE_BADGE[d.change_type].label}
                          </span>
                        </div>
                        <p className="mt-1 text-[#4B5563]">{d.explanation}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm">
                <h3 className="text-sm font-semibold text-[#1E2235]">
                  Technical Spec &amp; Dependency Changes
                </h3>
                <div className="mt-3 space-y-2 text-xs text-[#4B5563]">
                  {compareResult.technical_spec_diff.added_features.length > 0 && (
                    <p className="text-emerald-700">
                      <strong>+ Added Features:</strong>{' '}
                      {compareResult.technical_spec_diff.added_features.join(', ')}
                    </p>
                  )}
                  {compareResult.technical_spec_diff.removed_features.length > 0 && (
                    <p className="text-rose-700">
                      <strong>- Removed Features:</strong>{' '}
                      {compareResult.technical_spec_diff.removed_features.join(', ')}
                    </p>
                  )}
                  {compareResult.technical_spec_diff.added_stack_items.length > 0 && (
                    <p>
                      <strong>+ Stack Additions:</strong>{' '}
                      {compareResult.technical_spec_diff.added_stack_items.join(', ')}
                    </p>
                  )}
                  {compareResult.changed_dependencies.map((dep, i) => (
                    <div
                      key={i}
                      className="rounded border border-[#E6E8F0] bg-[#F8F8FB] px-2.5 py-1.5"
                    >
                      <span className="font-semibold uppercase">[{dep.change_type}]</span>{' '}
                      {dep.description}
                    </div>
                  ))}
                  {compareResult.changed_dependencies.length === 0 &&
                    compareResult.technical_spec_diff.added_features.length === 0 &&
                    compareResult.technical_spec_diff.removed_features.length === 0 && (
                      <p className="text-[#4B5563]">No dependency or tech stack changes detected.</p>
                    )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedDiffs.length === 0 ? (
                <div className="rounded-xl border border-[#E6E8F0] bg-white p-8 text-center text-xs text-[#4B5563]">
                  No requirements in this comparison category.
                </div>
              ) : (
                displayedDiffs.map((item) => {
                  const tone = CHANGE_BADGE[item.change_type];
                  return (
                    <div
                      key={item.key}
                      className={`rounded-xl border p-4 shadow-sm ${tone.borderCls}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#1E2235]">{item.title}</span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone.badgeCls}`}
                          >
                            {tone.label}
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-[#4B5563]">
                            {item.category}
                          </span>
                        </div>
                        {item.requires_client_reapproval && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            <AlertTriangle className="h-3 w-3" /> Client Re-Approval Required
                          </span>
                        )}
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-[#E6E8F0] bg-white/90 p-3 text-xs">
                          <p className="font-semibold text-[#4B5563]">
                            Previous (v{compareResult.base_version_number})
                          </p>
                          <p className="mt-1 text-[#1E2235]">
                            {item.original_content || 'Not present in baseline version.'}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#E6E8F0] bg-white/90 p-3 text-xs">
                          <p className="font-semibold text-[#5B35F5]">
                            Updated (v{compareResult.target_version_number})
                          </p>
                          <p className="mt-1 text-[#1E2235]">
                            {item.updated_content || 'Removed in updated version.'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563]">
                        <span>
                          <strong>Impact:</strong> {item.explanation}
                        </span>
                        {item.related_deliverables.length > 0 && (
                          <span>
                            <strong>Deliverables:</strong> {item.related_deliverables.join(', ')}
                          </span>
                        )}
                        {item.dependencies_affected.length > 0 && (
                          <span>
                            <strong>Dependencies:</strong> {item.dependencies_affected.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
