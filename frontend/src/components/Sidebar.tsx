import { useEffect } from 'react';
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FilePlus2,
  FileSearch,
  FileText,
  GitCompare,
  GitFork,
  HelpCircle,
  History,
  Layers,
  LayoutDashboard,
  MessageSquareMore,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AppPage } from '../types/analysis';

interface SidebarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  selectedFeaturesCount: number;
  savedProjectsCount: number;
  isAuthenticated: boolean;
  onOpenAuth: () => void;
}

const PRIMARY_NAV: Array<{
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'workspaces', label: 'Workspaces', icon: Briefcase },
  { id: 'new_project', label: 'New Project', icon: FilePlus2 },
  { id: 'requirement_analysis', label: 'Requirement Analysis', icon: FileSearch },
  { id: 'client_questions', label: 'Client Questions', icon: MessageSquareMore },
  { id: 'client_review', label: 'Client Review & Approval', icon: ShieldCheck },
  { id: 'version_history', label: 'Version History', icon: History },
  { id: 'scope_comparison', label: 'Scope Comparison', icon: GitCompare },
  { id: 'feature_library', label: 'Feature Library', icon: Layers },
  { id: 'traceability', label: 'Traceability', icon: GitFork },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'project_history', label: 'Project History', icon: History },
];

const SYSTEM_NAV: Array<{
  id: AppPage;
  label: string;
  icon: typeof Settings;
}> = [
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help_support', label: 'Help & Support', icon: HelpCircle },
];

export function Sidebar({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  selectedFeaturesCount,
  savedProjectsCount,
  isAuthenticated,
  onOpenAuth,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const renderNavItem = (
    item: { id: AppPage; label: string; icon: typeof LayoutDashboard },
    isMobileDrawer: boolean,
  ) => {
    const Icon = item.icon;
    const active = activePage === item.id;
    const compact = collapsed && !isMobileDrawer;
    let countBadge: number | undefined;
    if (item.id === 'project_history' && savedProjectsCount > 0) {
      countBadge = savedProjectsCount;
    } else if (item.id === 'feature_library' && selectedFeaturesCount > 0) {
      countBadge = selectedFeaturesCount;
    }

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        title={compact ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
        className={`group flex w-full items-center ${
          compact ? 'justify-center px-2' : 'justify-between px-3'
        } gap-2.5 rounded-lg py-2 text-left text-[13px] transition-colors ${
          active
            ? 'bg-[#F3F0FF] font-semibold text-[#4E31D4]'
            : 'font-medium text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              active ? 'text-[#6D4AFF]' : 'text-[#475569] group-hover:text-[#181826]'
            }`}
            aria-hidden="true"
          />
          {!compact && <span className="truncate">{item.label}</span>}
        </span>
        {!compact && countBadge !== undefined && (
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              active
                ? 'bg-white text-[#6D4AFF] shadow-sm'
                : 'bg-[#F1F5F9] text-[#475569]'
            }`}
          >
            {countBadge}
          </span>
        )}
      </button>
    );
  };

  const buildContent = (isMobileDrawer: boolean) => {
    const compact = collapsed && !isMobileDrawer;
    return (
      <div className="flex h-full flex-col bg-white">
        {/* Brand Header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-[#E5E7EB] ${
            compact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6D4AFF] text-white shadow-sm">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            {!compact && (
              <div className="leading-tight">
                <span className="block font-display text-[15px] font-bold tracking-tight text-[#181826]">
                  BriefReady
                </span>
                <span className="block text-[10px] font-medium text-[#475569]">
                  Requirement Intelligence
                </span>
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            !compact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-md p-1 text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}
        </div>

        {compact && !isMobileDrawer && (
          <div className="flex justify-center border-b border-[#E5E7EB] py-1.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-md p-1 text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Primary Workspace Navigation */}
        <nav aria-label="Workspace navigation" className="thin-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          <div className="space-y-0.5">
            {!compact && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                Platform
              </p>
            )}
            {PRIMARY_NAV.map((item) => renderNavItem(item, isMobileDrawer))}
          </div>

          <div className="space-y-0.5 border-t border-[#E5E7EB] pt-3">
            {!compact && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                System
              </p>
            )}
            {SYSTEM_NAV.map((item) => renderNavItem(item, isMobileDrawer))}
          </div>
        </nav>

        {/* Bottom Storage Status Card */}
        {!compact && (
          <div className="p-3">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F8FB] p-3 text-[11px] leading-relaxed">
              {isAuthenticated ? (
                <p className="text-[#475569]">
                  <span className="font-semibold text-[#181826]">Cloud Workspace Synced.</span>{' '}
                  Analyses remain verified by backend rules.
                </p>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-[#475569]">
                    Stateless processing. Guest drafts stay in browser storage until you sign in.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="font-semibold text-[#6D4AFF] hover:underline"
                  >
                    Sign in for cloud sync →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside
        aria-label="Primary workspace navigation sidebar"
        className={`hidden shrink-0 border-r border-[#E5E7EB] bg-white transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen">{buildContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          <div
            className="fixed inset-0 bg-[#181826]/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full w-64 border-r border-[#E5E7EB] bg-white shadow-popover">
            {buildContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
