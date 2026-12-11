import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  FilePlus2,
  FileSearch,
  FolderOpen,
  Layers,
} from 'lucide-react';
import {
  AnalyzeResponse,
  AppPage,
  CompletenessScore,
  ProjectTypeHint,
  SavedProjectRecord,
} from '../../types/analysis';
import { ClarificationStats } from '../../utils/briefSync';
import { DEMO_EXAMPLES } from '../../utils/examples';
import { CircularProgressRing } from '../../components/CircularProgressRing';
import { CompletenessScoreCard } from '../discovery/CompletenessScoreCard';
import { getArchetypeVisual } from '../discovery/categoryMapping';

interface DashboardViewProps {
  projectName: string;
  analysis: AnalyzeResponse | null;
  completeness: CompletenessScore | null;
  clarificationStats: ClarificationStats | null;
  selectedFeaturesCount: number;
  archetypeLabel: string;
  savedProjects: SavedProjectRecord[];
  onCreateNewProject: () => void;
  onNavigate: (page: AppPage) => void;
  onLaunchExample: (text: string, hint: ProjectTypeHint) => void;
  onLoadSavedProject: (id: string) => void;
}

const EXAMPLE_ACCENTS = [
  {
    bg: 'bg-[#EAF0FF]/65 hover:bg-[#EAF0FF]',
    border: 'border-[#4F6BED]/20 hover:border-[#4F6BED]',
    badge: 'bg-white text-[#4F6BED]',
    text: 'text-[#4F6BED]',
  },
  {
    bg: 'bg-[#FFF2E2]/70 hover:bg-[#FFF2E2]',
    border: 'border-[#E99A42]/25 hover:border-[#E99A42]',
    badge: 'bg-white text-[#C87922]',
    text: 'text-[#C87922]',
  },
  {
    bg: 'bg-[#E4F7F3]/70 hover:bg-[#E4F7F3]',
    border: 'border-[#159D91]/25 hover:border-[#159D91]',
    badge: 'bg-white text-[#159D91]',
    text: 'text-[#159D91]',
  },
  {
    bg: 'bg-[#F1EBFF]/70 hover:bg-[#F1EBFF]',
    border: 'border-[#8064D8]/25 hover:border-[#8064D8]',
    badge: 'bg-white text-[#8064D8]',
    text: 'text-[#8064D8]',
  },
];

export function DashboardView({
  projectName,
  analysis,
  completeness,
  clarificationStats,
  selectedFeaturesCount,
  archetypeLabel,
  savedProjects,
  onCreateNewProject,
  onNavigate,
  onLaunchExample,
  onLoadSavedProject,
}: DashboardViewProps) {
  const activeArchVisual = getArchetypeVisual(
    analysis?.discovery?.archetype_id || archetypeLabel.toLowerCase(),
  );
  const ActiveIcon = activeArchVisual.icon;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="rounded-2xl border border-[#4F6BED]/20 bg-gradient-to-br from-[#EAF0FF] via-[#F1EBFF]/80 to-[#E4F7F3]/80 p-5 shadow-card sm:p-7"
      >
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#20243A] sm:text-3xl">
              Turn unclear client requests into structured project briefs.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#73798C]">
              Paste an informal message, verify exact requirements against project checklists, interactively select features with smart recommendations, and export an evidence-backed scope.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onCreateNewProject}
                className="inline-flex items-center gap-2 rounded-xl bg-[#4F6BED] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] active:scale-[0.98]"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Create New Project
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requirement_analysis')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#EAECF2] bg-white px-4 py-2.5 text-sm font-semibold text-[#20243A] shadow-sm transition hover:border-[#4F6BED] hover:text-[#4F6BED]"
              >
                Open Analysis Workspace
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-4 self-start rounded-2xl border border-white/80 bg-white/90 p-4 shadow-sm lg:self-center">
            <CircularProgressRing
              percent={completeness?.overall_percent ?? (analysis ? 10 : 0)}
              size={84}
              strokeWidth={8}
              label="Scope"
              color="#4F6BED"
            />
            <div className="text-xs">
              <p className="font-semibold text-[#20243A]">
                {analysis ? projectName || archetypeLabel : 'Ready to Start'}
              </p>
              <p className="mt-0.5 text-[#73798C]">
                {analysis
                  ? `${selectedFeaturesCount} feature(s) selected`
                  : 'Create a project or run a sample'}
              </p>
              <p className="mt-1 font-medium text-[#8064D8]">
                {savedProjects.length} saved snapshot(s)
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Colorful Quick Actions */}
      <section aria-label="Quick actions">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#73798C]">
            Quick Actions
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={onCreateNewProject}
            className="group flex flex-col justify-between rounded-2xl border border-[#4F6BED]/20 bg-[#EAF0FF]/60 p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[#4F6BED] hover:bg-[#EAF0FF] hover:shadow-cardHover"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#4F6BED] shadow-sm">
                <FilePlus2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-sm font-bold text-[#20243A]">New Project Brief</p>
              <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                Start fresh from a client email, message, or short brief prompt.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#4F6BED]">
              Start draft <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('requirement_analysis')}
            className="group flex flex-col justify-between rounded-2xl border border-[#E99A42]/25 bg-[#FFF2E2]/65 p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[#E99A42] hover:bg-[#FFF2E2] hover:shadow-cardHover"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#C87922] shadow-sm">
                <FileSearch className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-sm font-bold text-[#20243A]">Requirement Analysis</p>
              <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                Verify evidence phrases, spot ambiguities, and answer client questions.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#C87922]">
              Open workspace <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('feature_library')}
            className="group flex flex-col justify-between rounded-2xl border border-[#8064D8]/25 bg-[#F1EBFF]/65 p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[#8064D8] hover:bg-[#F1EBFF] hover:shadow-cardHover"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8064D8] shadow-sm">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-sm font-bold text-[#20243A]">Feature Discovery</p>
              <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                Select pastel capability cards and explore next-level recommendations.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#8064D8]">
              Browse features <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('saved_requirements')}
            className="group flex flex-col justify-between rounded-2xl border border-[#159D91]/25 bg-[#E4F7F3]/65 p-4 text-left transition duration-150 hover:-translate-y-0.5 hover:border-[#159D91] hover:bg-[#E4F7F3] hover:shadow-cardHover"
          >
            <div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#159D91] shadow-sm">
                <BookmarkCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-3 font-display text-sm font-bold text-[#20243A]">Project Summary &amp; PDF</p>
              <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                Review scope estimates, architecture, and export 19-section PDFs.
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#159D91]">
              View summary <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* Active Project Status + Recent Projects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#73798C]">
            Project Status &amp; Requirement Completion Overview
          </h3>

          {analysis ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAECF2] pb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${activeArchVisual.iconBg} ${activeArchVisual.iconText}`}
                    >
                      <ActiveIcon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#73798C]">
                        Active Workspace
                      </p>
                      <h4 className="font-display text-base font-bold text-[#20243A]">
                        {projectName || archetypeLabel}
                      </h4>
                      <p className="text-xs text-[#73798C]">
                        {archetypeLabel} · {selectedFeaturesCount} feature(s) selected
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('requirement_analysis')}
                    className="rounded-xl bg-[#EAF0FF] px-3.5 py-2 text-xs font-semibold text-[#4F6BED] transition hover:bg-[#4F6BED] hover:text-white"
                  >
                    Continue Analysis
                  </button>
                </div>

                {/* Colorful Status Tiles */}
                <div className="mt-4 grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#399B70]/20 bg-[#E7F6ED]/75 p-3">
                    <p className="text-xs font-semibold text-[#399B70]">Confirmed</p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#20243A]">
                      {analysis.counts.confirmed}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E99A42]/25 bg-[#FFF2E2]/80 p-3">
                    <p className="text-xs font-semibold text-[#C87922]">Unclear</p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#20243A]">
                      {analysis.counts.unclear}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D96B9B]/25 bg-[#FCEBF3]/80 p-3">
                    <p className="text-xs font-semibold text-[#C24D81]">Missing</p>
                    <p className="mt-1 font-display text-2xl font-bold text-[#20243A]">
                      {analysis.counts.missing}
                    </p>
                  </div>
                </div>

                {clarificationStats && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4F6BED]/20 bg-[#EAF0FF]/65 px-4 py-3 text-xs">
                    <span className="font-medium text-[#20243A]">
                      <strong>
                        Clarifications: {clarificationStats.completedCount}/
                        {clarificationStats.completionTotal} completed
                      </strong>{' '}
                      <span className="text-[#73798C]">
                        ({clarificationStats.remainingQuestions} question(s) open)
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('requirement_analysis')}
                      className="font-semibold text-[#4F6BED] hover:underline"
                    >
                      Answer questions →
                    </button>
                  </div>
                )}
              </div>

              {completeness && <CompletenessScoreCard completeness={completeness} />}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#EAECF2] bg-white p-5 shadow-card">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0FF] text-[#4F6BED]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="font-display text-sm font-bold text-[#20243A]">
                    Launch an instant sample request
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
                    Pick any realistic client message below to test BriefReady&apos;s evidence highlighting, dynamic questions, and pastel feature recommendations immediately.
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DEMO_EXAMPLES.map((ex, idx) => {
                  const style = EXAMPLE_ACCENTS[idx % EXAMPLE_ACCENTS.length];
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => onLaunchExample(ex.text, ex.projectTypeHint)}
                      className={`rounded-xl border p-3.5 text-left transition duration-150 hover:-translate-y-0.5 ${style.bg} ${style.border}`}
                    >
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm ${style.badge}`}>
                        {ex.label}
                      </span>
                      <p className="mt-2 line-clamp-2 text-xs font-medium text-[#20243A]">
                        &ldquo;{ex.text}&rdquo;
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Recent Projects */}
        <section className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#73798C]">
              Recent Projects (Browser-Local)
            </h3>
            {savedProjects.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('my_projects')}
                className="text-xs font-semibold text-[#4F6BED] hover:underline"
              >
                View all
              </button>
            )}
          </div>

          <div className="rounded-2xl border border-[#EAECF2] bg-white p-4 shadow-card">
            {savedProjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#EAECF2] bg-[#F6F7FB] px-5 py-8 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1EBFF] text-[#8064D8]">
                  <FolderOpen className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-semibold text-[#20243A]">No saved projects yet</p>
                <p className="mx-auto mt-1 max-w-xs text-xs text-[#73798C]">
                  Save any analysed project from Project Summary — snapshots stay private inside your browser.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {savedProjects.slice(0, 5).map((proj) => {
                  const vis = getArchetypeVisual(proj.archetypeId);
                  const ProjIcon = vis.icon;
                  const readyStatus =
                    proj.completenessPercent >= 75
                      ? { label: 'Ready', cls: 'bg-[#E7F6ED] text-[#399B70]' }
                      : proj.missingCount > 0
                        ? { label: 'Needs Clarification', cls: 'bg-[#FFF2E2] text-[#C87922]' }
                        : { label: 'Draft', cls: 'bg-[#EAF0FF] text-[#4F6BED]' };

                  return (
                    <div
                      key={proj.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#EAECF2] bg-[#F6F7FB]/65 p-3 transition hover:border-[#4F6BED]/40 hover:bg-[#EAF0FF]/40"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${vis.iconBg} ${vis.iconText}`}
                        >
                          <ProjIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#20243A]">{proj.name}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className={`rounded-full px-2 py-0.5 font-semibold ${readyStatus.cls}`}>
                              {readyStatus.label}
                            </span>
                            <span className="font-mono font-semibold text-[#4F6BED]">
                              {proj.completenessPercent}%
                            </span>
                            <span className="text-[#73798C]">
                              · {proj.selectedFeatureIds.length + proj.customFeatures.length} features
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onLoadSavedProject(proj.id)}
                        className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#4F6BED] shadow-sm ring-1 ring-[#EAECF2] transition hover:bg-[#4F6BED] hover:text-white"
                      >
                        Open
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
