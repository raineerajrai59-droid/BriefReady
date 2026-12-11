import { useState } from 'react';
import { FilePlus2, Menu, ShieldCheck } from 'lucide-react';
import { AppPage, HealthResponse } from '../types/analysis';

interface TopBarProps {
  activePage: AppPage;
  projectName: string;
  completenessPercent: number | null;
  health: HealthResponse | null;
  onOpenMobileMenu: () => void;
  onCreateNewProject: () => void;
}

const PAGE_TITLES: Record<AppPage, { title: string; subtitle: string; badgeBg: string; badgeText: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Your project workspace, active briefs, and requirement completeness',
    badgeBg: 'bg-[#EAF0FF]',
    badgeText: 'text-[#4F6BED]',
  },
  new_project: {
    title: 'New Project',
    subtitle: 'Turn a client message into verified requirements & interactive features',
    badgeBg: 'bg-[#E4F7F3]',
    badgeText: 'text-[#159D91]',
  },
  my_projects: {
    title: 'My Projects',
    subtitle: 'Saved browser-local projects, active drafts, and completion status',
    badgeBg: 'bg-[#F1EBFF]',
    badgeText: 'text-[#8064D8]',
  },
  requirement_analysis: {
    title: 'Requirement Analysis',
    subtitle: 'Evidence-linked extraction, vague-term detection, and client clarification',
    badgeBg: 'bg-[#FFF2E2]',
    badgeText: 'text-[#C87922]',
  },
  feature_library: {
    title: 'Feature Library',
    subtitle: 'Interactive pastel capability catalog & smart multi-level recommendations',
    badgeBg: 'bg-[#EAF0FF]',
    badgeText: 'text-[#4F6BED]',
  },
  saved_requirements: {
    title: 'Project Summary',
    subtitle: 'Selected architecture, technical scope, 19-section report, and PDF export',
    badgeBg: 'bg-[#E7F6ED]',
    badgeText: 'text-[#399B70]',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Workspace estimation defaults, browser storage, and engine diagnostics',
    badgeBg: 'bg-[#FCEBF3]',
    badgeText: 'text-[#C24D81]',
  },
};

export function TopBar({
  activePage,
  projectName,
  completenessPercent,
  health,
  onOpenMobileMenu,
  onCreateNewProject,
}: TopBarProps) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const meta = PAGE_TITLES[activePage];

  return (
    <header className="sticky top-0 z-30 border-b border-[#EAECF2] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAECF2] bg-[#F6F7FB] text-[#20243A] hover:bg-[#EAF0FF] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-base font-bold text-[#20243A]">
                {meta.title}
              </h1>
              {projectName && (
                <span
                  className={`hidden items-center gap-1.5 truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:inline-flex ${meta.badgeBg} ${meta.badgeText}`}
                >
                  <span className="max-w-[180px] truncate">{projectName}</span>
                  {completenessPercent !== null && (
                    <span className="rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[10px]">
                      {completenessPercent}%
                    </span>
                  )}
                </span>
              )}
            </div>
            <p className="hidden truncate text-xs text-[#73798C] md:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPrivacyOpen((v) => !v)}
            aria-expanded={privacyOpen}
            aria-label="View privacy and stateless processing details"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#399B70]/25 bg-[#E7F6ED] px-3 py-1.5 text-xs font-semibold text-[#399B70] transition hover:bg-[#E7F6ED]/80"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Stateless · No DB</span>
            <span className="sm:hidden">Privacy</span>
          </button>

          {activePage !== 'new_project' && (
            <button
              type="button"
              onClick={onCreateNewProject}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] active:scale-[0.98]"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">Create New Project</span>
              <span className="min-[400px]:hidden">New</span>
            </button>
          )}
        </div>
      </div>

      {privacyOpen && (
        <div className="border-t border-[#EAECF2] bg-[#EAF0FF]/65 px-4 py-3 text-xs text-[#20243A] sm:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p>
              <strong className="font-semibold text-[#4F6BED]">Stateless Processing:</strong> BriefReady runs with zero user database and never persists or logs client requests on servers.{' '}
              <span className="text-[#73798C]">
                Active engine:{' '}
                <span className="font-mono font-semibold text-[#20243A]">
                  {health?.ai_configured ? health.ai_provider : 'Deterministic Rule-Only Mode'}
                </span>
              </span>
            </p>
            <button
              type="button"
              onClick={() => setPrivacyOpen(false)}
              className="self-start rounded-lg border border-[#EAECF2] bg-white px-3 py-1 text-[11px] font-semibold text-[#20243A] hover:bg-[#F6F7FB] sm:self-center"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
