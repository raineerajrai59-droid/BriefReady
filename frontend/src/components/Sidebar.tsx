import {
  BookmarkCheck,
  FileCheck2,
  FilePlus2,
  FileSearch,
  FolderKanban,
  LayoutDashboard,
  Layers,
  Settings,
  X,
} from 'lucide-react';
import { AppPage } from '../types/analysis';

interface SidebarProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  hasAnalysis: boolean;
  selectedFeaturesCount: number;
  savedProjectsCount: number;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  icon: typeof LayoutDashboard;
  iconColor: string;
  activeBg: string;
  activeText: string;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    iconColor: 'text-[#4F6BED]',
    activeBg: 'bg-[#EAF0FF]',
    activeText: 'text-[#4F6BED]',
  },
  {
    id: 'new_project',
    label: 'New Project',
    icon: FilePlus2,
    iconColor: 'text-[#159D91]',
    activeBg: 'bg-[#E4F7F3]',
    activeText: 'text-[#159D91]',
  },
  {
    id: 'my_projects',
    label: 'My Projects',
    icon: FolderKanban,
    iconColor: 'text-[#8064D8]',
    activeBg: 'bg-[#F1EBFF]',
    activeText: 'text-[#8064D8]',
  },
  {
    id: 'requirement_analysis',
    label: 'Requirement Analysis',
    icon: FileSearch,
    iconColor: 'text-[#E99A42]',
    activeBg: 'bg-[#FFF2E2]',
    activeText: 'text-[#C87922]',
  },
  {
    id: 'feature_library',
    label: 'Feature Library',
    icon: Layers,
    iconColor: 'text-[#4F6BED]',
    activeBg: 'bg-[#EAF0FF]',
    activeText: 'text-[#4F6BED]',
  },
  {
    id: 'saved_requirements',
    label: 'Saved Requirements',
    icon: BookmarkCheck,
    iconColor: 'text-[#399B70]',
    activeBg: 'bg-[#E7F6ED]',
    activeText: 'text-[#399B70]',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    iconColor: 'text-[#D96B9B]',
    activeBg: 'bg-[#FCEBF3]',
    activeText: 'text-[#C24D81]',
  },
];

export function Sidebar({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  selectedFeaturesCount,
  savedProjectsCount,
}: SidebarProps) {
  const handleSelect = (page: AppPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand Lockup */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#EAECF2] px-4">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F6BED] to-[#8064D8] text-white shadow-sm">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block font-display text-[15px] font-bold tracking-tight text-[#20243A]">
              BriefReady
            </span>
            <span className="block text-[11px] font-medium text-[#73798C]">
              Never Assume. Clarify.
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#73798C] hover:bg-[#F6F7FB] hover:text-[#20243A] lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Workspace navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[#73798C]">
          Workspace
        </p>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          let countBadge: number | undefined;
          if (item.id === 'my_projects' && savedProjectsCount > 0) {
            countBadge = savedProjectsCount;
          } else if (item.id === 'feature_library' && selectedFeaturesCount > 0) {
            countBadge = selectedFeaturesCount;
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`group flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] transition-all duration-150 ${
                active
                  ? `${item.activeBg} font-semibold ${item.activeText}`
                  : 'font-medium text-[#20243A]/85 hover:bg-[#F6F7FB] hover:text-[#20243A]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                    active ? item.activeText : item.iconColor
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {countBadge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    active
                      ? 'bg-white text-[#20243A] shadow-sm'
                      : 'bg-[#F6F7FB] text-[#73798C]'
                  }`}
                >
                  {countBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Principle Footer Card */}
      <div className="p-3">
        <div className="rounded-xl border border-[#159D91]/20 bg-[#E4F7F3]/75 p-3 text-[11px] leading-relaxed">
          <p className="text-[#73798C]">
            Stateless processing. Saved projects live locally in your browser.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-[#EAECF2] bg-white lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          <div
            className="fixed inset-0 bg-[#20243A]/25 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full w-64 border-r border-[#EAECF2] bg-white shadow-popover">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
