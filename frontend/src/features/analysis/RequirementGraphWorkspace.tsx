import { useMemo, useState } from 'react';
import { GitFork, List, Plus, Search } from 'lucide-react';
import {
  ClarificationQuestion,
  FindingItem,
  FindingStatus,
  PriorityLevel,
  RequirementComment,
} from '../../types/analysis';
import { RequirementGraphCanvas } from './RequirementGraphCanvas';
import { RequirementDetailPanel } from './RequirementDetailPanel';
import { RequirementsTab } from './RequirementsTab';

interface RequirementGraphWorkspaceProps {
  projectTitle: string;
  requestText: string;
  findings: FindingItem[];
  questions: ClarificationQuestion[];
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
  onInspectEvidence: (findingId: string) => void;
  onJumpToQuestions: () => void;
}

export function RequirementGraphWorkspace({
  projectTitle,
  requestText,
  findings,
  questions,
  selectedFindingId,
  onSelectFinding,
  commentsByFinding,
  onAddComment,
  onUpdateFinding,
  onAddRequirement,
  onInspectEvidence,
  onJumpToQuestions,
}: RequirementGraphWorkspaceProps) {
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FindingStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('feature');
  const [newStatus, setNewStatus] = useState<FindingStatus>('confirmed');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('MEDIUM');

  const categories = useMemo(
    () => Array.from(new Set(findings.map((f) => f.category))).sort(),
    [findings],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return findings.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (priorityFilter !== 'ALL' && f.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${f.title} ${f.explanation} ${f.source_phrase} ${f.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, searchQuery, statusFilter, categoryFilter, priorityFilter]);

  const effectiveSelectedId =
    selectedFindingId && findings.some((f) => f.id === selectedFindingId)
      ? selectedFindingId
      : filtered[0]?.id ?? findings[0]?.id ?? null;

  const selectedFinding = findings.find((f) => f.id === effectiveSelectedId) ?? null;
  const linkedQuestion = selectedFinding
    ? questions.find((q) => q.finding_id === selectedFinding.id) ?? null
    : null;

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddRequirement({
      title: newTitle.trim(),
      description: newDesc.trim(),
      category: newCategory,
      status: newStatus,
      priority: newPriority,
    });
    setNewTitle('');
    setNewDesc('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Top Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Workspace visualization mode"
            className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] p-0.5 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setViewMode('graph')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                viewMode === 'graph'
                  ? 'bg-white text-[#6D4AFF] shadow-sm'
                  : 'text-[#64748B] hover:text-[#181826]'
              }`}
            >
              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
              Graph View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                viewMode === 'list'
                  ? 'bg-white text-[#6D4AFF] shadow-sm'
                  : 'text-[#64748B] hover:text-[#181826]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Structured List View
            </button>
          </div>
          <span className="hidden text-xs text-[#64748B] sm:inline">
            Showing {filtered.length} of {findings.length} requirement node(s)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD6FE] bg-[#F3F0FF] px-3 py-1.5 text-xs font-semibold text-[#6D4AFF] hover:bg-[#6D4AFF] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Requirement
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="rounded-xl border border-[#DDD6FE] bg-[#F3F0FF]/45 p-4"
        >
          <p className="text-xs font-bold text-[#181826]">Add Custom Requirement Node</p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Requirement title..."
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#181826] sm:col-span-4"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description / acceptance detail..."
              className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs text-[#181826] sm:col-span-3"
            />
            <select
              aria-label="New requirement category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs capitalize text-[#181826] sm:col-span-2"
            >
              {['feature', 'scope', 'purpose', 'design', 'timeline', 'integration', 'decision'].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </select>
            <select
              aria-label="New requirement status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as FindingStatus)}
              className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs font-semibold text-[#181826] sm:col-span-1"
            >
              <option value="confirmed">Confirmed</option>
              <option value="unclear">Unclear</option>
              <option value="missing">Missing</option>
            </select>
            <div className="flex gap-1.5 sm:col-span-2">
              <select
                aria-label="New requirement priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
                className="flex-1 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5 text-xs font-semibold text-[#181826]"
              >
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B39E6]"
              >
                Add
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 3-PART WORKSPACE: LEFT COLLECTION + CENTER GRAPH/LIST + RIGHT DETAIL PANEL */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT PANEL: Collection & Filters */}
        <aside className="flex flex-col rounded-xl border border-[#E5E7EB] bg-white p-3.5 shadow-card xl:col-span-3 xl:max-h-[600px]">
          <div className="space-y-2.5 border-b border-[#E5E7EB] pb-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search requirements..."
                aria-label="Filter requirement collection by search"
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-1.5 pl-8 pr-2.5 text-xs text-[#181826] placeholder:text-[#94A3B8] focus:border-[#6D4AFF] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap gap-1" role="group" aria-label="Status filter">
              {(['all', 'confirmed', 'unclear', 'missing'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold capitalize transition ${
                    statusFilter === st
                      ? 'bg-[#6D4AFF] text-white'
                      : 'bg-[#F8F8FB] text-[#64748B] hover:text-[#181826]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Category & Priority */}
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-w-0 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2 py-1.5 text-[11px] font-medium capitalize text-[#181826]"
              >
                <option value="ALL">Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)}
                className="min-w-0 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] px-2 py-1.5 text-[11px] font-medium text-[#181826]"
              >
                <option value="ALL">Priorities</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
          </div>

          <ul className="thin-scroll mt-3 max-h-[420px] flex-1 space-y-1.5 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <li className="py-6 text-center text-xs text-[#64748B]">
                No requirements match these filters.
              </li>
            ) : (
              filtered.map((f) => {
                const active = f.id === effectiveSelectedId;
                const dotColor =
                  f.status === 'confirmed'
                    ? 'bg-emerald-500'
                    : f.status === 'unclear'
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => onSelectFinding(f.id)}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        active
                          ? 'border-[#6D4AFF] bg-[#F3F0FF] shadow-sm'
                          : 'border-[#E5E7EB] bg-white hover:border-[#DDD6FE] hover:bg-[#F8F8FB]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#64748B]">
                          <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                          {f.id}
                        </span>
                        <span className="text-[10px] font-semibold text-[#64748B]">
                          {f.priority}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 font-semibold text-[#181826]">{f.title}</p>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </aside>

        {/* CENTER WORKSPACE: Interactive Graph OR Structured List */}
        <div className="min-w-0 xl:col-span-5 xl:min-h-[600px]">
          {viewMode === 'graph' ? (
            <RequirementGraphCanvas
              projectTitle={projectTitle}
              requestText={requestText}
              findings={filtered}
              selectedFindingId={effectiveSelectedId}
              onSelectFinding={(id) => onSelectFinding(id)}
            />
          ) : (
            <div className="thin-scroll max-h-[600px] overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white p-4">
              <RequirementsTab
                findings={filtered}
                onUpdateFinding={onUpdateFinding}
                onInspectEvidence={onInspectEvidence}
                onJumpToQuestions={onJumpToQuestions}
              />
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Selected Requirement Details, Editable Fields & Comments */}
        <div className="min-w-0 xl:col-span-4 xl:max-h-[600px]">
          <RequirementDetailPanel
            finding={selectedFinding}
            allFindings={findings}
            linkedQuestion={linkedQuestion}
            comments={selectedFinding ? commentsByFinding[selectedFinding.id] ?? [] : []}
            onSelectFinding={(id) => onSelectFinding(id)}
            onUpdateFinding={onUpdateFinding}
            onAddComment={onAddComment}
            onInspectEvidence={onInspectEvidence}
            onJumpToQuestions={onJumpToQuestions}
          />
        </div>
      </div>
    </div>
  );
}
