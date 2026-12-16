import { useMemo, useState } from 'react';
import { Eye, FileSearch, GitFork, Search } from 'lucide-react';
import { AnalyzeResponse, SourceOriginType } from '../../types/analysis';
import { OriginBadge, PriorityBadge, StatusBadge } from '../../components/StatusBadge';

interface TraceabilityViewProps {
  analysis: AnalyzeResponse | null;
  onInspectInGraph: (findingId: string) => void;
  onInspectEvidence: (findingId: string) => void;
  onStartNewProject: () => void;
}

export function TraceabilityView({
  analysis,
  onInspectInGraph,
  onInspectEvidence,
  onStartNewProject,
}: TraceabilityViewProps) {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | SourceOriginType>('ALL');

  const findings = analysis?.findings ?? [];

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      const effectiveSource =
        f.source_type ??
        (f.origin === 'checklist_gap' || !f.evidence ? 'checklist_inference' : 'explicit_evidence');
      if (sourceFilter !== 'ALL' && effectiveSource !== sourceFilter) return false;
      if (q) {
        const hay = `${f.id} ${f.title} ${f.source_phrase} ${f.reasoning ?? ''} ${f.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, search, sourceFilter]);

  if (!analysis) {
    return (
      <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-white px-6 py-12 text-center shadow-card">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
          <GitFork className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-3 font-display text-base font-bold text-[#181826]">
          No Active Analysis for Traceability
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-[#475569]">
          Analyse a client request first to inspect character-offset source quotes, AI inference reasoning, and dependency traceability.
        </p>
        <button
          type="button"
          onClick={onStartNewProject}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
        >
          <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
          Analyse a Client Request
        </button>
      </div>
    );
  }

  const verifiedEvidenceCount = findings.filter((f) => f.evidence !== null).length;
  const inferredCount = findings.filter((f) => f.evidence === null).length;

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-base font-bold text-[#181826]">
            Requirement Traceability Matrix
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Every extracted or inferred requirement traced back to verified client text offsets, deterministic rule matches, and upstream dependencies.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
            {verifiedEvidenceCount} Verified Source Spans
          </span>
          <span className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 font-semibold text-violet-700">
            {inferredCount} Checklist / AI Inferences
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 shadow-card">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#475569]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, evidence, or reasoning..."
            aria-label="Search traceability matrix"
            className="w-64 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-1.5 pl-8 pr-3 text-xs text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none sm:w-80"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by source origin">
          {(
            [
              ['ALL', 'All Sources'],
              ['explicit_evidence', 'Verified Evidence'],
              ['rule_detected', 'Rule Flagged'],
              ['checklist_inference', 'AI / Checklist Inference'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setSourceFilter(val)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                sourceFilter === val
                  ? 'bg-[#6D4AFF] text-white'
                  : 'bg-[#F8F8FB] text-[#475569] hover:text-[#181826]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Traceability Table */}
      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E5E7EB] text-left text-xs">
            <thead className="bg-[#F8F8FB] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              <tr>
                <th className="px-4 py-3">ID &amp; Requirement</th>
                <th className="px-4 py-3">Status &amp; Priority</th>
                <th className="px-4 py-3">Source Evidence / AI Inference</th>
                <th className="px-4 py-3">Dependencies &amp; Related</th>
                <th className="px-4 py-3">Why Generated</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {rows.map((f) => (
                <tr key={f.id} className="hover:bg-[#F8F8FB]/70">
                  <td className="max-w-[220px] px-4 py-3 align-top">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-[#6D4AFF]">{f.id}</span>
                      <span className="rounded bg-[#F8F8FB] px-1.5 py-0.5 text-[10px] capitalize text-[#475569]">
                        {f.category}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-[#181826]">{f.title}</p>
                    <div className="mt-1.5">
                      <OriginBadge
                        origin={f.origin}
                        userEdited={f.user_edited}
                        sourceType={f.source_type}
                      />
                    </div>
                  </td>

                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-col items-start gap-1.5">
                      <StatusBadge status={f.status} />
                      <PriorityBadge priority={f.priority} />
                    </div>
                  </td>

                  <td className="max-w-[230px] px-4 py-3 align-top">
                    {f.evidence ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2 font-mono text-[11px] text-[#181826]">
                        &ldquo;{f.source_phrase}&rdquo;
                        <span className="mt-1 block text-[10px] text-emerald-700">
                          chars {f.evidence.start_char}–{f.evidence.end_char}
                        </span>
                      </div>
                    ) : (
                      <span className="inline-block rounded-lg border border-violet-200 bg-violet-50/60 px-2.5 py-1.5 text-[11px] text-violet-800">
                        Not explicitly stated — inferred checklist gap
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 align-top">
                    {(f.depends_on?.length ?? 0) === 0 && (f.related_finding_ids?.length ?? 0) === 0 ? (
                      <span className="text-[#475569]">Root / standalone</span>
                    ) : (
                      <div className="space-y-1 text-[11px]">
                        {(f.depends_on?.length ?? 0) > 0 && (
                          <p className="font-medium text-[#6D4AFF]">
                            Depends: {f.depends_on?.join(', ')}
                          </p>
                        )}
                        {(f.related_finding_ids?.length ?? 0) > 0 && (
                          <p className="text-[#475569]">
                            Related: {f.related_finding_ids?.slice(0, 4).join(', ')}
                          </p>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="max-w-[260px] px-4 py-3 align-top leading-relaxed text-[#475569]">
                    {f.reasoning || f.explanation}
                  </td>

                  <td className="px-4 py-3 text-right align-top">
                    <div className="inline-flex flex-col items-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectInGraph(f.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2.5 py-1 text-[11px] font-semibold text-[#6D4AFF] hover:bg-[#6D4AFF] hover:text-white"
                      >
                        <GitFork className="h-3 w-3" aria-hidden="true" />
                        Graph Node
                      </button>
                      {f.evidence && (
                        <button
                          type="button"
                          onClick={() => onInspectEvidence(f.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#181826] hover:border-[#6D4AFF]"
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Span
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
