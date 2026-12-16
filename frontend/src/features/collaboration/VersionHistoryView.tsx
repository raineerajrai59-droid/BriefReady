import React, { useState } from 'react';
import {
  Activity,
  GitBranch,
  GitCompare,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { AnalyzeResponse, CollaborationStateResponse } from '../../types/analysis';

interface VersionHistoryViewProps {
  analysis: AnalyzeResponse | null;
  projectName: string;
  collabState: CollaborationStateResponse | null;
  collabLoading: boolean;
  onSyncCollab: () => void;
  onPublishVersion: (label: string, summary: string, isPublished?: boolean) => Promise<unknown>;
  onRestoreVersion: (versionId: string) => void;
  onOpenScopeCompare: (baseVersionId?: string, targetVersionId?: string) => void;
  onGoToAnalysis: () => void;
}

export function VersionHistoryView({
  analysis,
  projectName,
  collabState,
  collabLoading,
  onSyncCollab,
  onPublishVersion,
  onRestoreVersion,
  onOpenScopeCompare,
  onGoToAnalysis,
}: VersionHistoryViewProps) {
  const [label, setLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!analysis) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-[#E6E8F0] bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#F4F1FF] text-[#6D4AFF]">
          <History className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#1E2235]">No Versions Recorded Yet</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563]">
          Analyse a client request first to initialize version snapshots and track revisions.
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

  const versions = collabState?.versions || [];
  const auditLogs = collabState?.audit_logs || [];

  const submitPublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onPublishVersion(
        label.trim() || `Revision ${versions.length + 1}`,
        summary.trim() || 'Saved brief revision snapshot',
        isPublished,
      );
      setLabel('');
      setSummary('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header & Save New Immutable Version */}
      <div className="rounded-xl border border-[#E6E8F0] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-semibold text-[#1E2235]">
                Brief Version History &amp; Revision Audit
              </h1>
              <span className="rounded-full border border-violet-200 bg-[#F4F1FF] px-2.5 py-0.5 text-xs font-medium text-[#5B35F5]">
                {versions.length} Version(s)
              </span>
            </div>
            <p className="mt-1 text-sm text-[#4B5563]">
              Every published brief creates an immutable historical snapshot. Restoring an earlier
              version creates a new working revision so client audit trails are never overwritten.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSyncCollab}
              disabled={collabLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${collabLoading ? 'animate-spin' : ''}`} />
              {collabState ? 'Refresh History' : 'Initialize Version Tracking'}
            </button>
            {versions.length >= 2 && (
              <button
                type="button"
                onClick={() => onOpenScopeCompare(versions[1]?.id, versions[0]?.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5]"
              >
                <GitCompare className="h-3.5 w-3.5" /> Compare Latest Versions
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={submitPublish}
          className="mt-4 grid gap-3 rounded-lg border border-[#E6E8F0] bg-[#F8F8FB] p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-[#4B5563]">Version Label</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={`e.g., ${projectName || 'Brief'} v${(collabState?.current_version ?? 1) + 1} Sign-off`}
              className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-[#4B5563]">Revision Summary</label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Summary of added/updated requirements..."
              className="mt-1 w-full rounded-lg border border-[#D8DCE6] bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="flex items-end justify-between gap-2 sm:col-span-3">
            <label className="flex items-center gap-1.5 text-xs text-[#4B5563]">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
              />
              Published
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5B35F5] disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Revision'}
            </button>
          </div>
        </form>
      </div>

      {/* Main Split: Versions Timeline + Audit Events */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <h2 className="text-sm font-semibold text-[#1E2235]">Saved Brief Versions</h2>
          {versions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8DCE6] bg-white p-8 text-center text-xs text-[#4B5563]">
              Click "Initialize Version Tracking" or save a revision above to snapshot this project.
            </div>
          ) : (
            versions.map((ver, idx) => (
              <div
                key={ver.id}
                className="rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm transition hover:border-violet-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F4F1FF] px-2 py-0.5 text-xs font-bold text-[#5B35F5]">
                        <GitBranch className="h-3 w-3" /> v{ver.version_number}
                      </span>
                      <span className="text-sm font-semibold text-[#1E2235]">{ver.label}</span>
                      {ver.is_published ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" /> Published Snapshot
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          Working Snapshot
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">
                      By <strong>{ver.created_by}</strong> ({ver.author_type}) ·{' '}
                      {new Date(ver.created_at).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenScopeCompare(ver.id, versions[0].id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E6E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#1E2235] hover:bg-[#F8F8FB]"
                      >
                        <GitCompare className="h-3.5 w-3.5 text-[#6D4AFF]" /> Compare to Latest
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRestoreVersion(ver.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-[#F4F1FF] px-2.5 py-1 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore as New Revision
                    </button>
                  </div>
                </div>

                {ver.summary && <p className="mt-2 text-xs text-[#4B5563]">{ver.summary}</p>}
                {ver.client_feedback_summary && (
                  <p className="mt-2 rounded-md border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs text-amber-900">
                    Client Feedback: {ver.client_feedback_summary}
                  </p>
                )}
                {ver.approval_snapshot && ver.approval_snapshot.total > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                      Approved: {ver.approval_snapshot.approved}
                    </span>
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                      Changes Requested: {ver.approval_snapshot.changes_requested}
                    </span>
                    <span className="rounded bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                      Rejected: {ver.approval_snapshot.rejected}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                      Pending: {ver.approval_snapshot.pending_review}
                    </span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Audit Trail */}
        <div className="space-y-3 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#6D4AFF]" />
            <h2 className="text-sm font-semibold text-[#1E2235]">Collaboration Audit Log</h2>
          </div>
          <div className="max-h-[540px] space-y-2 overflow-y-auto rounded-xl border border-[#E6E8F0] bg-white p-4 shadow-sm">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#4B5563]">No audit events logged yet.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="border-b border-[#F0F1F6] pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1E2235]">{log.summary}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        log.actor_type === 'client'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#F4F1FF] text-[#5B35F5]'
                      }`}
                    >
                      {log.actor_name}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#4B5563]">
                    {log.event_type} · {new Date(log.created_at).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
