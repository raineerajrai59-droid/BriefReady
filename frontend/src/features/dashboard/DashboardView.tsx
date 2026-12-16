import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderOpen,
  HelpCircle,
  Layers,
  UploadCloud,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AnalyzeResponse,
  AppPage,
  DocumentRecord,
  ProjectTypeHint,
  ReadinessInsights,
  SavedProjectRecord,
} from '../../types/analysis';
import { ClarificationStats } from '../../utils/briefSync';
import { DEMO_EXAMPLES } from '../../utils/examples';
import { ReadinessInsightsCard } from '../insights/ReadinessInsightsCard';

interface DashboardViewProps {
  workspaceName: string;
  isAuthenticated: boolean;
  guestProjectsCount: number;
  onMigrateGuestProjects: () => Promise<void>;
  projectName: string;
  analysis: AnalyzeResponse | null;
  clarificationStats: ClarificationStats | null;
  readinessInsights: ReadinessInsights;
  dashboardStats: {
    totalProjects: number;
    completedBriefs: number;
    pendingRequirements: number;
    unresolvedQuestions: number;
    readinessScore: number;
  };
  selectedFeaturesCount: number;
  archetypeLabel: string;
  savedProjects: SavedProjectRecord[];
  documents: DocumentRecord[];
  activityLog: ActivityLogEntry[];
  onCreateNewProject: () => void;
  onNavigate: (page: AppPage) => void;
  onJumpToQuestions: () => void;
  onLaunchExample: (text: string, hint: ProjectTypeHint) => void;
  onLoadSavedProject: (id: string, targetPage?: AppPage) => void;
}

export function DashboardView({
  workspaceName,
  isAuthenticated,
  guestProjectsCount,
  onMigrateGuestProjects,
  projectName,
  analysis,
  clarificationStats,
  readinessInsights,
  dashboardStats,
  selectedFeaturesCount,
  archetypeLabel,
  savedProjects,
  documents,
  activityLog,
  onCreateNewProject,
  onNavigate,
  onJumpToQuestions,
  onLaunchExample,
  onLoadSavedProject,
}: DashboardViewProps) {
  return (
    <div className="space-y-6">
      {/* Contextual Migration Suggestion ONLY if signed in & local guest drafts exist */}
      {isAuthenticated && guestProjectsCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F3F0FF] px-4 py-3 text-xs">
          <p className="text-[#181826]">
            <strong>{guestProjectsCount} local guest draft(s)</strong> detected in this browser. Move them safely into <strong>{workspaceName}</strong> without losing edits.
          </p>
          <button
            type="button"
            onClick={() => void onMigrateGuestProjects()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B39E6]"
          >
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            Migrate Guest Projects
          </button>
        </div>
      )}

      {/* Workspace Header Card */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#181826]">
              Turn unclear client requests into structured project briefs.
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
              Extract verified requirements with character-offset evidence, map dependencies interactively, clarify open client decisions, and export confirmed briefs.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onCreateNewProject}
                className="inline-flex items-center gap-2 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5B39E6]"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Create New Project
              </button>
              <button
                type="button"
                onClick={() => onNavigate('requirement_analysis')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#181826] transition hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
              >
                Open Requirement Workspace
              </button>
              <button
                type="button"
                onClick={() => onNavigate('feature_library')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-xs font-semibold text-[#475569] transition hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
              >
                <Layers className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
                Feature Library
              </button>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2 text-xs font-semibold text-[#475569] transition hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
              >
                <FileText className="h-3.5 w-3.5 text-[#6D4AFF]" aria-hidden="true" />
                Documents
              </button>
            </div>
          </div>

          {/* Active Workspace Readiness Pill */}
          <div className="flex shrink-0 items-center gap-4 rounded-xl border border-[#E5E7EB] bg-[#F8F8FB] px-4 py-3.5">
            <div className="text-center">
              <span className="block font-display text-2xl font-bold text-[#6D4AFF]">
                {dashboardStats.readinessScore}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Readiness
              </span>
            </div>
            <div className="h-10 w-px bg-[#E5E7EB]" />
            <div className="text-xs">
              <p className="font-semibold text-[#181826]">
                {analysis ? projectName || archetypeLabel : workspaceName}
              </p>
              <p className="mt-0.5 text-[#475569]">
                {analysis
                  ? `${selectedFeaturesCount} feature(s) · ${analysis.counts.total_findings} nodes`
                  : `${savedProjects.length} saved project(s)`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Real Enterprise Metrics Row (Zero Fake Stats) */}
      <section aria-label="Workspace metrics" className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Total Projects</span>
            <FolderOpen className="h-4 w-4 text-[#6D4AFF]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#181826]">
            {dashboardStats.totalProjects}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">
            {isAuthenticated ? 'Cloud workspace' : 'Browser session'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Completed Briefs</span>
            <FileCheck2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#181826]">
            {dashboardStats.completedBriefs}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">Generated &amp; verified</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Pending Requirements</span>
            <Activity className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#181826]">
            {dashboardStats.pendingRequirements}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">Unclear + missing items</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Unresolved Questions</span>
            <HelpCircle className="h-4 w-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#181826]">
            {dashboardStats.unresolvedQuestions}
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">Awaiting client decision</p>
        </div>

        <div className="col-span-2 rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/55 p-4 shadow-card lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-[#6D4AFF]">
            <span className="font-semibold">Readiness Score</span>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#181826]">
            {dashboardStats.readinessScore}%
          </p>
          <p className="mt-0.5 text-[11px] text-[#475569]">Estimated clarity index</p>
        </div>
      </section>

      {/* Active Analysis Intelligence OR Quick Sample Requests */}
      {analysis ? (
        <div className="space-y-5">
          <ReadinessInsightsCard
            insights={readinessInsights}
            onJumpToQuestions={onJumpToQuestions}
            onJumpToFeatures={() => onNavigate('feature_library')}
          />

          {clarificationStats && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-white px-5 py-3.5 text-xs shadow-card">
              <span>
                <strong>
                  Active Project Clarification: {clarificationStats.completedCount}/
                  {clarificationStats.completionTotal} Completed
                </strong>{' '}
                <span className="text-[#475569]">
                  ({analysis.counts.confirmed} confirmed · {analysis.counts.unclear} unclear ·{' '}
                  {analysis.counts.missing} missing)
                </span>
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('traceability')}
                  className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 font-semibold text-[#181826] hover:border-[#6D4AFF]"
                >
                  View Traceability
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('requirement_analysis')}
                  className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 font-semibold text-white hover:bg-[#5B39E6]"
                >
                  Open Graph Workspace →
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#181826]">
                Launch a Sample Client Request
              </h3>
              <p className="text-xs text-[#475569]">
                Run any sample prompt through the live verification pipeline to explore the interactive Requirement Graph, Traceability Matrix, and Document Center.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => onLaunchExample(ex.text, ex.projectTypeHint)}
                className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#F8F8FB] p-3.5 text-left transition hover:border-[#6D4AFF] hover:bg-[#F3F0FF]/45"
              >
                <div>
                  <span className="inline-block rounded bg-white px-2 py-0.5 text-[11px] font-bold text-[#6D4AFF] ring-1 ring-[#E5E7EB]">
                    {ex.label}
                  </span>
                  <p className="mt-2 line-clamp-2 text-xs font-medium text-[#181826]">
                    &ldquo;{ex.text}&rdquo;
                  </p>
                </div>
                <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D4AFF]">
                  Analyse sample <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recent Activity & Recently Updated Briefs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
            <h3 className="font-display text-sm font-bold text-[#181826]">
              Recently Updated Briefs ({savedProjects.length + documents.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('project_history')}
              className="text-xs font-semibold text-[#6D4AFF] hover:underline"
            >
              Project History →
            </button>
          </div>

          {savedProjects.length === 0 && documents.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#475569]">
              No briefs saved yet. Run an analysis and save your project from Documents or Project History.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {documents.slice(0, 3).map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#181826]">{doc.title}</p>
                    <p className="text-[11px] text-[#475569]">
                      v{doc.version}.0 · {new Date(doc.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('documents')}
                    className="shrink-0 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6D4AFF] hover:border-[#6D4AFF]"
                  >
                    Open
                  </button>
                </li>
              ))}
              {savedProjects.slice(0, 4).map((proj) => (
                <li
                  key={proj.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#181826]">{proj.name}</p>
                    <p className="text-[11px] text-[#475569]">
                      {proj.archetypeLabel} · {proj.completenessPercent}% complete
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadSavedProject(proj.id)}
                    className="shrink-0 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6D4AFF] hover:border-[#6D4AFF]"
                  >
                    Resume
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
            <h3 className="font-display text-sm font-bold text-[#181826]">
              Recent Project Activity
            </h3>
            <span className="text-[11px] font-mono text-[#475569]">Live log</span>
          </div>

          {activityLog.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#475569]">
              Analysis events, requirement edits, clarification answers, and exports will log here automatically.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {activityLog.slice(0, 6).map((act) => (
                <li
                  key={act.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#181826]">{act.action}</p>
                    <p className="truncate text-[11px] text-[#475569]">{act.detail}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#475569]">
                    {new Date(act.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
