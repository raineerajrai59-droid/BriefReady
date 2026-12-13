import { useState } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Cloud,
  FolderOpen,
  Lock,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { SavedProjectRecord, WorkspaceRecord } from '../../types/analysis';

interface WorkspacesViewProps {
  isAuthenticated: boolean;
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string | null;
  onSelectWorkspace: (id: string) => void;
  onCreateWorkspace: (name: string, description: string) => Promise<unknown>;
  savedProjects: SavedProjectRecord[];
  guestProjectsCount: number;
  onMigrateGuestProjects: () => Promise<void>;
  onOpenAuth: () => void;
  onLoadProject: (id: string) => void;
  onCreateNewProject: () => void;
}

export function WorkspacesView({
  isAuthenticated,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onCreateWorkspace,
  savedProjects,
  guestProjectsCount,
  onMigrateGuestProjects,
  onOpenAuth,
  onLoadProject,
  onCreateNewProject,
}: WorkspacesViewProps) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError('Workspace name must be at least 2 characters.');
      return;
    }
    setCreating(true);
    try {
      await onCreateWorkspace(name.trim(), desc.trim());
      setName('');
      setDesc('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create workspace.');
    } finally {
      setCreating(false);
    }
  };

  const handleMigrate = async () => {
    setMigrating(true);
    try {
      await onMigrateGuestProjects();
    } finally {
      setMigrating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Guest Mode Notice OR Cloud Workspace Banner */}
      {!isAuthenticated ? (
        <section className="rounded-xl border border-[#DDD6FE] bg-white p-5 shadow-card">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
                <Briefcase className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181826]">
                  Guest Local Workspace (Active)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  You currently have <strong className="text-[#181826]">{guestProjectsCount}</strong> browser-local project snapshot(s). Guest projects stay strictly inside this browser and can be lost if browser storage is cleared. Sign in optionally for multi-workspace cloud organization and cross-device sync.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={onCreateNewProject}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#181826] hover:border-[#6D4AFF]"
              >
                + New Guest Project
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In to Sync Cloud Workspaces
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F0FF] text-[#6D4AFF]">
                <Cloud className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[#181826]">
                  Cloud Workspaces
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Organize client briefs, version history, and requirement graphs across workspaces.
                </p>
              </div>
            </div>

            {guestProjectsCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMigrate()}
                disabled={migrating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F3F0FF] px-3.5 py-2 text-xs font-semibold text-[#6D4AFF] hover:bg-[#6D4AFF] hover:text-white disabled:opacity-50"
              >
                <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                {migrating
                  ? 'Migrating...'
                  : `Migrate ${guestProjectsCount} Guest Project(s) to Active Workspace`}
              </button>
            )}
          </div>

          {/* Workspace Cards */}
          <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws) => {
              const active = ws.id === activeWorkspaceId;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => onSelectWorkspace(ws.id)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-[#6D4AFF] bg-[#F3F0FF]/55 shadow-sm'
                      : 'border-[#E5E7EB] bg-[#F8F8FB]/70 hover:border-[#DDD6FE]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#181826]">
                        {ws.name}
                      </span>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#6D4AFF] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {ws.description || 'Enterprise requirement workspace'}
                    </p>
                  </div>
                  <p className="mt-3 font-mono text-[11px] font-semibold text-[#6D4AFF]">
                    {ws.project_count} project(s)
                  </p>
                </button>
              );
            })}
          </div>

          {/* Create New Workspace */}
          <form onSubmit={handleCreate} className="mt-5 border-t border-[#E5E7EB] pt-4">
            <p className="text-xs font-bold text-[#181826]">Create New Workspace</p>
            {formError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">{formError}</p>
            )}
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Workspace name (e.g. Healthcare Clients)"
                className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs text-[#181826] sm:col-span-4"
              />
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Optional description..."
                className="rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-3 py-2 text-xs text-[#181826] sm:col-span-6"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6] sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {creating ? 'Creating...' : 'Create'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Projects inside current workspace */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-card">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
          <h3 className="font-display text-sm font-bold text-[#181826]">
            Projects in Active Workspace ({savedProjects.length})
          </h3>
          <button
            type="button"
            onClick={onCreateNewProject}
            className="text-xs font-semibold text-[#6D4AFF] hover:underline"
          >
            + Create New Project
          </button>
        </div>

        {savedProjects.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#64748B]">
            <FolderOpen className="mx-auto h-7 w-7 text-[#94A3B8]" aria-hidden="true" />
            <p className="mt-2 font-semibold text-[#181826]">No projects in this workspace yet</p>
            <p className="mt-0.5">Run an analysis and save your brief to organize it here.</p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {savedProjects.map((proj) => (
              <div
                key={proj.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB]/75 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#181826]">{proj.name}</p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {proj.archetypeLabel} · {proj.completenessPercent}% complete
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadProject(proj.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#6D4AFF] hover:border-[#6D4AFF]"
                >
                  Open <ArrowRightOrUp />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ArrowRightOrUp() {
  return <ArrowUpRight className="h-3 w-3" aria-hidden="true" />;
}
