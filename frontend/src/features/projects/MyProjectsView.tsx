import { useMemo, useState } from 'react';
import { FilePlus2, FolderOpen, Search, Trash2 } from 'lucide-react';
import { SavedProjectRecord } from '../../types/analysis';
import { getArchetypeVisual } from '../discovery/categoryMapping';

interface MyProjectsViewProps {
  savedProjects: SavedProjectRecord[];
  onCreateNewProject: () => void;
  onLoadProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export function MyProjectsView({
  savedProjects,
  onCreateNewProject,
  onLoadProject,
  onDeleteProject,
}: MyProjectsViewProps) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedProjects;
    return savedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.archetypeLabel.toLowerCase().includes(q) ||
        p.requestText.toLowerCase().includes(q),
    );
  }, [savedProjects, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#8064D8]/20 bg-gradient-to-r from-[#F1EBFF]/80 via-white to-[#EAF0FF]/75 p-4 shadow-card sm:flex-row sm:items-center sm:p-5">
        <div>
          <h2 className="font-display text-base font-bold text-[#20243A]">
            Saved Browser Projects
          </h2>
          <p className="mt-0.5 text-xs text-[#73798C]">
            Snapshots stored locally inside your browser. Zero client messages are stored on servers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#73798C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search saved projects"
              className="rounded-xl border border-[#EAECF2] bg-white py-2 pl-8 pr-3 text-xs text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={onCreateNewProject}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3F59D4]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Project
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#8064D8]/30 bg-white px-6 py-12 text-center shadow-card">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1EBFF] text-[#8064D8]">
            <FolderOpen className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 font-display text-sm font-bold text-[#20243A]">
            {savedProjects.length === 0 ? 'No saved projects yet' : 'No matching projects found'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#73798C]">
            {savedProjects.length === 0
              ? 'Run an analysis or pick features in Feature Library, then save your project from Project Summary.'
              : 'Clear your search query to view all saved projects.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((proj) => {
            const vis = getArchetypeVisual(proj.archetypeId);
            const ProjIcon = vis.icon;
            return (
              <div
                key={proj.id}
                className="flex flex-col justify-between rounded-2xl border border-[#EAECF2] bg-white p-4 shadow-card transition duration-150 hover:-translate-y-0.5 hover:border-[#4F6BED]/40 hover:shadow-cardHover"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${vis.iconBg} ${vis.iconText}`}
                      >
                        <ProjIcon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-[#20243A]">
                          {proj.name}
                        </h3>
                        <p className="truncate text-[11px] font-medium text-[#73798C]">
                          {proj.archetypeLabel}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EAF0FF] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#4F6BED]">
                      {proj.completenessPercent}%
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#73798C]">
                    &ldquo;{proj.requestText || proj.projectDescription}&rdquo;
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-[#E7F6ED] px-2 py-0.5 text-[#399B70]">
                      {proj.confirmedCount} Confirmed
                    </span>
                    <span className="rounded-full bg-[#FFF2E2] px-2 py-0.5 text-[#C87922]">
                      {proj.unclearCount} Unclear
                    </span>
                    <span className="rounded-full bg-[#FCEBF3] px-2 py-0.5 text-[#C24D81]">
                      {proj.missingCount} Missing
                    </span>
                    <span className="rounded-full bg-[#F1EBFF] px-2 py-0.5 text-[#8064D8]">
                      {proj.selectedFeatureIds.length + proj.customFeatures.length} Features
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#EAECF2] pt-3">
                  <button
                    type="button"
                    onClick={() => onLoadProject(proj.id)}
                    className="rounded-xl bg-[#4F6BED] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#3F59D4]"
                  >
                    Open Project
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={`Delete project ${proj.name}`}
                    className="rounded-lg p-1.5 text-[#73798C] transition hover:bg-[#FCEBF3] hover:text-[#C24D81]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
