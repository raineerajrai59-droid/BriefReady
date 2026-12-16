import { useMemo, useState } from 'react';
import { Clock, Cloud, FilePlus2, FolderOpen, HardDrive, Search, Trash2 } from 'lucide-react';
import { ActivityLogEntry, AppPage, SavedProjectRecord } from '../../types/analysis';

interface ProjectHistoryViewProps {
  savedProjects: SavedProjectRecord[];
  activityLog: ActivityLogEntry[];
  isAuthenticated: boolean;
  onCreateNewProject: () => void;
  onLoadProject: (id: string, targetPage?: AppPage) => void;
  onDeleteProject: (id: string) => void;
}

export function ProjectHistoryView({
  savedProjects,
  activityLog,
  isAuthenticated,
  onCreateNewProject,
  onLoadProject,
  onDeleteProject,
}: ProjectHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'READY' | 'NEEDS_WORK'>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedProjects.filter((p) => {
      if (statusFilter === 'READY' && (p.readinessScore ?? p.completenessPercent) < 75) return false;
      if (statusFilter === 'NEEDS_WORK' && (p.readinessScore ?? p.completenessPercent) >= 75) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.archetypeLabel.toLowerCase().includes(q) ||
          p.requestText.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [savedProjects, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-[#181826]">
              Project History &amp; Snapshots
            </h2>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4E31D4]">
              {isAuthenticated ? (
                <>
                  <Cloud className="h-3 w-3" aria-hidden="true" /> Cloud Synced
                </>
              ) : (
                <>
                  <HardDrive className="h-3 w-3" aria-hidden="true" /> Browser Local (Guest)
                </>
              )}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#475569]">
            Resume previous requirement analyses, compare version readiness, or open saved documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search project history"
              className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-1.5 pl-8 pr-3 text-xs text-[#181826] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter projects by readiness"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'READY' | 'NEEDS_WORK')}
            className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2.5 py-1.5 text-xs font-medium text-[#181826]"
          >
            <option value="ALL">All Statuses</option>
            <option value="READY">Ready (75%+)</option>
            <option value="NEEDS_WORK">In Clarification (&lt;75%)</option>
          </select>

          <button
            type="button"
            onClick={onCreateNewProject}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#5B39E6]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Project
          </button>
        </div>
      </div>

      {/* Main Grid: Saved Projects + Recent Activity Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-white px-6 py-12 text-center shadow-card">
              <FolderOpen className="mx-auto h-8 w-8 text-[#6D4AFF]" aria-hidden="true" />
              <p className="mt-3 font-display text-sm font-bold text-[#181826]">
                {savedProjects.length === 0 ? 'No saved projects yet' : 'No matching projects found'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#475569]">
                Run a client request analysis and save your snapshot from Documents or Project Summary to track version history here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filtered.map((proj) => (
                <div
                  key={proj.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card transition hover:border-[#DDD6FE]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-[#181826]">
                          {proj.name}
                        </h3>
                        <p className="text-[11px] font-medium text-[#475569]">
                          {proj.archetypeLabel} · v{proj.version ?? 1}.0
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-[#F3F0FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#6D4AFF]">
                        {proj.readinessScore ?? proj.completenessPercent}%
                      </span>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-xs text-[#475569]">
                      &ldquo;{proj.requestText || proj.projectDescription}&rdquo;
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
                        {proj.confirmedCount} Confirmed
                      </span>
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
                        {proj.unclearCount} Unclear
                      </span>
                      <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-700">
                        {proj.missingCount} Missing
                      </span>
                      <span className="rounded bg-[#F8F8FB] px-2 py-0.5 text-[#475569]">
                        {proj.selectedFeatureIds.length + proj.customFeatures.length} Features
                      </span>
                    </div>

                    <p className="mt-2.5 flex items-center gap-1 text-[10px] text-[#475569]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Updated {new Date(proj.updatedAt || proj.savedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-3">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onLoadProject(proj.id, 'requirement_analysis')}
                        className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B39E6]"
                      >
                        Open Project
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadProject(proj.id, 'documents')}
                        className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#181826] hover:border-[#6D4AFF]"
                      >
                        Documents
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete project ${proj.name}`}
                      className="rounded-md p-1.5 text-[#475569] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity Timeline */}
        <aside className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card lg:col-span-4">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#475569]">
            Recent Session Activity ({activityLog.length})
          </h3>
          {activityLog.length === 0 ? (
            <p className="mt-3 text-xs text-[#475569]">
              Actions taken during requirement analysis, clarification, and PDF export appear here automatically.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {activityLog.slice(0, 12).map((act) => (
                <li key={act.id} className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#181826]">{act.action}</span>
                    <span className="text-[10px] text-[#475569]">
                      {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#475569]">{act.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
