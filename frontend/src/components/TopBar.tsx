import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { AppPage, HealthResponse, UserProfile } from '../types/analysis';

interface SearchResultItem {
  id: string;
  kind: 'Requirement' | 'Project' | 'Feature';
  title: string;
  subtitle: string;
  onSelect: () => void;
}

interface NotificationEntry {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'error';
  targetPage: AppPage;
  read: boolean;
}

interface TopBarProps {
  activePage: AppPage;
  workspaceName: string;
  projectName: string;
  completenessPercent: number | null;
  health: HealthResponse | null;
  isAuthenticated: boolean;
  user: UserProfile | null;
  notifications: NotificationEntry[];
  onMarkAllRead: () => void;
  onSearchGlobal: (query: string) => SearchResultItem[];
  onOpenMobileMenu: () => void;
  onCreateNewProject: () => void;
  onNavigate: (page: AppPage) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const PAGE_LABELS: Record<AppPage, string> = {
  dashboard: 'Dashboard',
  workspaces: 'Workspaces',
  new_project: 'New Project',
  requirement_analysis: 'Requirement Analysis',
  client_questions: 'Client Questions',
  client_review: 'Client Review & Approval',
  version_history: 'Version History',
  scope_comparison: 'Scope Comparison',
  feature_library: 'Feature Library',
  traceability: 'Traceability',
  documents: 'Documents',
  project_history: 'Project History',
  settings: 'Settings',
  help_support: 'Help & Support',
};

export function TopBar({
  activePage,
  workspaceName,
  projectName,
  completenessPercent,
  health,
  isAuthenticated,
  user,
  notifications,
  onMarkAllRead,
  onSearchGlobal,
  onOpenMobileMenu,
  onCreateNewProject,
  onNavigate,
  onOpenAuth,
  onSignOut,
}: TopBarProps) {
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    if (!notifOpen && !accountOpen && !searchFocused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setAccountOpen(false);
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen, accountOpen, searchFocused]);

  const searchResults = searchText.trim() ? onSearchGlobal(searchText) : [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const initials = user
    ? user.full_name
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'GU';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile drawer trigger + Breadcrumb */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] text-[#181826] hover:bg-[#F3F0FF] lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => onNavigate('workspaces')}
              className="hidden max-w-[130px] shrink-0 truncate font-medium text-[#475569] hover:text-[#6D4AFF] xl:inline-block"
            >
              {workspaceName}
            </button>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#475569] xl:inline" aria-hidden="true" />
            {projectName && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('requirement_analysis')}
                  className="hidden min-w-0 max-w-[190px] truncate font-medium text-[#475569] hover:text-[#6D4AFF] md:inline-block"
                >
                  {projectName}
                </button>
                <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#475569] md:inline" aria-hidden="true" />
              </>
            )}
            <span className="min-w-0 truncate font-display text-xs font-bold text-[#181826] sm:text-sm">
              {PAGE_LABELS[activePage]}
            </span>
            {completenessPercent !== null && (
              <span className="ml-1 hidden shrink-0 rounded-md border border-[#DDD6FE] bg-[#F3F0FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6D4AFF] sm:inline-flex">
                {completenessPercent}%
              </span>
            )}
          </nav>
        </div>

        {/* Right: Search + Notifications + Account + New Project */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Global Search */}
          <div className="relative hidden md:block">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#475569]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search requirements, projects..."
              aria-label="Global workspace search"
              className="w-40 rounded-lg border border-[#E5E7EB] bg-[#F8F8FB] py-1.5 pl-8 pr-3 text-xs text-[#181826] placeholder:text-[#525C6B] focus:border-[#6D4AFF] focus:bg-white focus:outline-none lg:w-48"
            />

            {searchFocused && searchText.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-popover">
                {searchResults.length === 0 ? (
                  <p className="px-3.5 py-3 text-xs text-[#475569]">
                    No matching requirements, features, or projects.
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {searchResults.map((res) => (
                      <li key={res.id}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            res.onSelect();
                            setSearchText('');
                            setSearchFocused(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#F3F0FF]/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#181826]">{res.title}</p>
                            <p className="truncate text-[11px] text-[#475569]">{res.subtitle}</p>
                          </div>
                          <span className="shrink-0 rounded bg-[#F8F8FB] px-1.5 py-0.5 text-[10px] font-semibold text-[#6D4AFF]">
                            {res.kind}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Engine Privacy Badge */}
          <span
            title={
              health?.ai_configured
                ? `Stateless AI via ${health.ai_provider} + deterministic verification`
                : 'Rule-only deterministic engine running cleanly'
            }
            className="hidden items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 2xl:inline-flex"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {health?.ai_configured ? health.ai_provider : 'Rule Verified'}
          </span>

          {/* Notifications Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setAccountOpen(false);
              }}
              aria-label="Open notifications"
              aria-expanded={notifOpen}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#475569] hover:border-[#6D4AFF] hover:text-[#6D4AFF]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#6D4AFF] px-1 font-mono text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-popover">
                <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3.5 py-2.5">
                  <span className="text-xs font-bold text-[#181826]">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="text-[11px] font-semibold text-[#6D4AFF] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="px-3.5 py-4 text-xs text-[#475569]">
                    No active risk or clarification alerts.
                  </p>
                ) : (
                  <ul className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(n.targetPage);
                            setNotifOpen(false);
                          }}
                          className={`block w-full px-3.5 py-2.5 text-left hover:bg-[#F8F8FB] ${
                            !n.read ? 'bg-[#F3F0FF]/45' : ''
                          }`}
                        >
                          <p className="text-xs font-semibold text-[#181826]">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#475569]">{n.description}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Account / Guest Profile Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAccountOpen((v) => !v);
                setNotifOpen(false);
              }}
              aria-label="Open account menu"
              aria-expanded={accountOpen}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs font-medium text-[#181826] hover:border-[#6D4AFF]"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold ${
                  isAuthenticated
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-[#F3F0FF] text-[#6D4AFF]'
                }`}
              >
                {isAuthenticated ? initials : <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
              <span className="hidden max-w-[110px] truncate sm:inline">
                {isAuthenticated ? user?.full_name : 'Guest'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-1.5 w-64 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-popover">
                <div className="border-b border-[#E5E7EB] bg-[#F8F8FB] px-3.5 py-2.5">
                  <p className="truncate text-xs font-bold text-[#181826]">
                    {isAuthenticated ? user?.full_name : 'Guest Session'}
                  </p>
                  <p className="truncate text-[11px] text-[#475569]">
                    {isAuthenticated ? user?.email : 'Browser-local temporary persistence'}
                  </p>
                </div>
                <div className="p-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('workspaces');
                      setAccountOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]"
                  >
                    Workspaces ({workspaceName})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('settings');
                      setAccountOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[#475569] hover:bg-[#F8F8FB] hover:text-[#181826]"
                  >
                    Account &amp; Engine Settings
                  </button>
                  {isAuthenticated ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onSignOut();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-[#E5E7EB] px-2.5 py-2 text-left font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenAuth();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg bg-[#F3F0FF] px-2.5 py-2 text-left font-semibold text-[#6D4AFF] hover:bg-[#6D4AFF] hover:text-white"
                    >
                      <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign In / Create Account
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Primary Action */}
          {activePage !== 'new_project' && (
            <button
              type="button"
              onClick={onCreateNewProject}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#5B39E6]"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Create New Project</span>
              <span className="sm:hidden">New</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
