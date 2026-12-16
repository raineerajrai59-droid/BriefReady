import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ArchetypeInfo,
  CompletenessScore,
  CustomFeatureItem,
  FeatureCatalogItem,
  FeatureCatalogResponse,
  FeatureDependencyAlert,
  FeatureIncompatibilityAlert,
  FeatureRecommendationItem,
} from '../../types/analysis';
import { CircularProgressRing } from '../../components/CircularProgressRing';
import { FeatureCard } from './FeatureCard';
import { CustomFeatureModal } from './CustomFeatureModal';
import {
  CATEGORY_THEMES,
  SIDEBAR_CATEGORIES,
  SidebarCategory,
  categorizeFeatureForSidebar,
} from './categoryMapping';

type CategoryFilterSelection = 'RECOMMENDED_BLUEPRINT' | 'ALL' | SidebarCategory;
type BadgeFilterMode = 'ALL' | 'required' | 'recommended' | 'advanced' | 'optional';

interface FeatureDiscoveryViewProps {
  archetypeId: string;
  archetypeLabel: string;
  archetypes: ArchetypeInfo[];
  onChangeArchetype: (archetypeId: string) => void;
  catalog: FeatureCatalogResponse | null;
  catalogLoading: boolean;
  catalogError?: string | null;
  catalogUsingCache?: boolean;
  onRetryCatalog?: () => void;
  selectedFeatureIds: string[];
  customFeatures: CustomFeatureItem[];
  recommendations: FeatureRecommendationItem[];
  missingDependencies: FeatureDependencyAlert[];
  incompatibilities: FeatureIncompatibilityAlert[];
  completeness: CompletenessScore | null;
  recommendLoading: boolean;
  onToggleFeature: (featureId: string) => void;
  onAddFeaturesBulk: (featureIds: string[]) => void;
  onClearSelections: () => void;
  onUndoSelection: () => void;
  canUndo: boolean;
  onDismissRecommendation: (featureId: string) => void;
  onAddCustomFeature: (
    name: string,
    category: SidebarCategory,
    description: string,
  ) => Promise<void>;
  onRemoveCustomFeature: (customId: string) => void;
  onContinueToSummary: () => void;
}

const REC_PRIORITY_BADGE: Record<FeatureRecommendationItem['priority'], string> = {
  required: 'bg-[#FCEBF3] text-[#9D2F61] border-[#D96B9B]/30',
  recommended: 'bg-[#FFF2E2] text-[#9A4D00] border-[#E99A42]/30',
  optional: 'bg-white text-[#475569] border-[#EAECF2]',
};

export function FeatureDiscoveryView({
  archetypeId,
  archetypeLabel,
  archetypes,
  onChangeArchetype,
  catalog,
  catalogLoading,
  catalogError,
  catalogUsingCache = false,
  onRetryCatalog,
  selectedFeatureIds,
  customFeatures,
  recommendations,
  missingDependencies,
  incompatibilities,
  completeness,
  recommendLoading,
  onToggleFeature,
  onAddFeaturesBulk,
  onClearSelections,
  onUndoSelection,
  canUndo,
  onDismissRecommendation,
  onAddCustomFeature,
  onRemoveCustomFeature,
  onContinueToSummary,
}: FeatureDiscoveryViewProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilterSelection>('RECOMMENDED_BLUEPRINT');
  const [searchQuery, setSearchQuery] = useState('');
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilterMode>('ALL');
  const [recsExpanded, setRecsExpanded] = useState(true);
  const [showAllRecs, setShowAllRecs] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const features = useMemo(() => catalog?.features ?? [], [catalog]);

  const featureById = useMemo(() => {
    const map: Record<string, FeatureCatalogItem> = {};
    for (const f of features) map[f.id] = f;
    return map;
  }, [features]);

  const featureNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const f of features) map[f.id] = f.name;
    return map;
  }, [features]);

  const selectedSet = useMemo(() => new Set(selectedFeatureIds), [selectedFeatureIds]);

  const activeArchetype = useMemo(
    () => archetypes.find((a) => a.id === archetypeId) ?? null,
    [archetypes, archetypeId],
  );

  const blueprintFeatureSet = useMemo(() => {
    if (!activeArchetype) return new Set<string>();
    return new Set([
      ...activeArchetype.core_feature_ids,
      ...activeArchetype.missing_essential_ids,
      ...activeArchetype.suggested_advanced_ids,
    ]);
  }, [activeArchetype]);

  const categoryCounts = useMemo(() => {
    const counts: Record<SidebarCategory, number> = {
      Authentication: 0,
      'User Management': 0,
      Dashboard: 0,
      Payments: 0,
      'E-commerce': 0,
      Communication: 0,
      'AI & Automation': 0,
      Security: 0,
      Analytics: 0,
      Integrations: 0,
      Notifications: 0,
      'Other Features': 0,
    };
    for (const f of features) {
      counts[categorizeFeatureForSidebar(f)] += 1;
    }
    return counts;
  }, [features]);

  const visibleFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return features.filter((f) => {
      if (q) {
        const hay = `${f.name} ${f.description} ${f.category} ${f.why_useful}`.toLowerCase();
        if (!hay.includes(q)) return false;
      } else if (selectedCategory === 'RECOMMENDED_BLUEPRINT') {
        if (blueprintFeatureSet.size > 0 && !blueprintFeatureSet.has(f.id)) {
          return false;
        }
      } else if (selectedCategory !== 'ALL') {
        if (categorizeFeatureForSidebar(f) !== selectedCategory) {
          return false;
        }
      }

      if (badgeFilter === 'required' && f.priority !== 'required') return false;
      if (badgeFilter === 'recommended' && f.priority !== 'recommended') return false;
      if (badgeFilter === 'optional' && f.priority !== 'optional') return false;
      if (badgeFilter === 'advanced' && f.level !== 'advanced') return false;
      return true;
    });
  }, [features, searchQuery, selectedCategory, blueprintFeatureSet, badgeFilter]);

  const handleSelectAllRelevant = () => {
    const ids = [
      ...(activeArchetype?.core_feature_ids ?? []),
      ...(activeArchetype?.missing_essential_ids ?? []),
    ];
    if (ids.length > 0) {
      onAddFeaturesBulk(ids);
    } else {
      onAddFeaturesBulk(visibleFeatures.slice(0, 6).map((f) => f.id));
    }
  };

  if (catalogLoading && !catalog) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading feature catalog"
        className="grid grid-cols-1 gap-5 lg:grid-cols-12"
      >
        <div className="h-64 animate-pulse rounded-2xl border border-[#EAECF2] bg-white lg:col-span-3" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#EAECF2] bg-white lg:col-span-6" />
        <div className="h-64 animate-pulse rounded-2xl border border-[#EAF0FF] bg-[#EAF0FF]/60 lg:col-span-3" />
      </div>
    );
  }

  if (!catalog && catalogError) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-bold text-[#181826]">
          Feature Catalog Unavailable
        </h2>
        <p className="mt-1.5 text-sm text-[#475569]">{catalogError}</p>
        {onRetryCatalog && (
          <button
            type="button"
            onClick={onRetryCatalog}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#6D4AFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B39E6]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Loading Catalog
          </button>
        )}
      </div>
    );
  }

  const totalSelected = selectedFeatureIds.length + customFeatures.length;

  return (
    <div className="space-y-5">
      {(catalogUsingCache || catalogError) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
        >
          <span>
            Showing previously synced feature catalog while reconnecting to the backend server.
          </span>
          {onRetryCatalog && (
            <button
              type="button"
              onClick={onRetryCatalog}
              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Reconnect Now
            </button>
          )}
        </div>
      )}
      {/* Top Toolbar */}
      <div className="rounded-2xl border border-[#EAECF2] bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {archetypes.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold text-[#475569]">Blueprint:</span>
                <select
                  aria-label="Project Blueprint Template"
                  value={archetypeId}
                  onChange={(e) => onChangeArchetype(e.target.value)}
                  className="max-w-[215px] truncate rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
                >
                  {archetypes.map((arch) => (
                    <option key={arch.id} value={arch.id}>
                      {arch.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search features..."
                aria-label="Search features in library"
                className="w-48 rounded-xl border border-[#EAECF2] bg-[#F6F7FB] py-1.5 pl-8 pr-3 text-xs text-[#20243A] placeholder:text-[#475569] focus:border-[#4F6BED] focus:bg-white focus:outline-none sm:w-56"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter features by badge">
              {(
                [
                  ['ALL', 'All'],
                  ['required', 'Required'],
                  ['recommended', 'Recommended'],
                  ['advanced', 'Advanced'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setBadgeFilter(mode)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    badgeFilter === mode
                      ? 'bg-[#4F6BED] text-white'
                      : 'bg-[#F6F7FB] text-[#475569] hover:bg-[#EAF0FF] hover:text-[#4F6BED]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {canUndo && (
              <button
                type="button"
                onClick={onUndoSelection}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-2.5 py-1.5 text-xs font-semibold text-[#20243A] hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={handleSelectAllRelevant}
              className="inline-flex items-center gap-1 rounded-xl bg-[#E4F7F3] px-3 py-1.5 text-xs font-semibold text-[#159D91] transition hover:bg-[#159D91] hover:text-white"
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              Select Essentials
            </button>
            <button
              type="button"
              onClick={onClearSelections}
              disabled={totalSelected === 0}
              className="rounded-xl border border-[#EAECF2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#9D2F61] disabled:opacity-40"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8064D8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#6E52C5]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Custom Feature
            </button>
          </div>
        </div>
      </div>

      {/* 3-COLUMN DISCOVERY WORKSPACE */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT: Color-Coded Category Navigation */}
        <aside className="min-w-0 lg:col-span-3">
          <div className="rounded-2xl border border-[#EAECF2] bg-white p-3.5 shadow-card lg:sticky lg:top-20">
            <p className="px-2 pb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Color Categories
            </p>
            <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:pb-0">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('RECOMMENDED_BLUEPRINT');
                  setSearchQuery('');
                }}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                  selectedCategory === 'RECOMMENDED_BLUEPRINT' && !searchQuery
                    ? 'bg-[#EAF0FF] text-[#4F6BED]'
                    : 'text-[#20243A] hover:bg-[#F6F7FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[#4F6BED] shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  Recommended Blueprint
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-[#4F6BED]">
                  {blueprintFeatureSet.size}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSearchQuery('');
                }}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                  selectedCategory === 'ALL' && !searchQuery
                    ? 'bg-[#EAF0FF] text-[#4F6BED]'
                    : 'text-[#20243A] hover:bg-[#F6F7FB]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4F6BED]" />
                  All Library Features
                </span>
                <span className="font-mono text-[11px] text-[#475569]">{features.length}</span>
              </button>

              <div className="my-1.5 hidden border-t border-[#EAECF2] lg:block" />

              {SIDEBAR_CATEGORIES.map((category) => {
                const theme = CATEGORY_THEMES[category];
                const CatIcon = theme.icon;
                const active = selectedCategory === category && !searchQuery;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(category);
                      setSearchQuery('');
                    }}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? `${theme.badgeBg} font-bold ${theme.badgeText}`
                        : 'font-medium text-[#20243A]/85 hover:bg-[#F6F7FB]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                          active ? 'bg-white shadow-sm' : theme.iconBg
                        } ${theme.iconText}`}
                      >
                        <CatIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{category}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#475569]">
                      {categoryCounts[category]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* CENTER: Soft Purple Recommendation Banner + Pastel Feature Cards Grid */}
        <div className="min-w-0 space-y-5 lg:col-span-6">
          {/* Missing Dependencies / Incompatibility Guardrails */}
          {(missingDependencies.length > 0 || incompatibilities.length > 0) && (
            <div className="space-y-2.5">
              {missingDependencies.length > 0 && (
                <div className="rounded-2xl border border-[#E99A42]/30 bg-[#FFF2E2] p-4 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#9A4D00]">
                    <AlertTriangle className="h-4 w-4 text-[#E99A42]" aria-hidden="true" />
                    Missing Prerequisite Dependencies ({missingDependencies.length})
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {missingDependencies.map((dep) => (
                      <div
                        key={`${dep.feature_id}-${dep.required_by_id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-sm"
                      >
                        <span className="text-[#20243A]">
                          <strong>{dep.feature_name}</strong> required by{' '}
                          <strong>{dep.required_by_name}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFeature(dep.feature_id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#4F6BED] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3F59D4]"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          Add {dep.feature_name}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {incompatibilities.length > 0 && (
                <div className="rounded-2xl border border-[#D96B9B]/35 bg-[#FCEBF3] p-4 shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#9D2F61]">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Incompatible Feature Combination
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {incompatibilities.map((inc) => (
                      <div
                        key={`${inc.feature_a_id}-${inc.feature_b_id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-sm"
                      >
                        <span className="text-[#20243A]">{inc.reason}</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleFeature(inc.feature_a_id)}
                            className="rounded-lg bg-[#FCEBF3] px-2 py-0.5 text-[11px] font-semibold text-[#9D2F61]"
                          >
                            Remove {inc.feature_a_name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFeature(inc.feature_b_id)}
                            className="rounded-lg bg-[#FCEBF3] px-2 py-0.5 text-[11px] font-semibold text-[#9D2F61]"
                          >
                            Remove {inc.feature_b_name}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Visually Distinct Soft Purple Smart Recommendation Section */}
          {recommendations.length > 0 && (
            <section className="rounded-2xl border border-[#8064D8]/25 bg-gradient-to-br from-[#F1EBFF] via-[#F1EBFF]/75 to-[#EAF0FF]/70 shadow-card">
              <button
                type="button"
                onClick={() => setRecsExpanded((v) => !v)}
                aria-expanded={recsExpanded}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#8064D8] shadow-sm">
                    <GitBranch className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#20243A]">
                      Smart Next-Level Recommendations ({recommendations.length})
                    </h3>
                    <p className="text-xs text-[#475569]">
                      Contextual follow-up capabilities unlocked by your selections
                    </p>
                  </div>
                </div>
                <span className="rounded-xl bg-white/90 p-1.5 text-[#8064D8] shadow-sm">
                  {recsExpanded ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {recsExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-[#8064D8]/15"
                  >
                    <div className="space-y-2.5 p-3.5">
                      {(showAllRecs ? recommendations.slice(0, 12) : recommendations.slice(0, 3)).map((rec) => {
                        const isAdded = selectedSet.has(rec.feature_id);
                        return (
                          <div
                            key={rec.feature_id}
                            className="rounded-xl border border-[#8064D8]/15 bg-white p-3.5 shadow-sm transition hover:border-[#8064D8]/45"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2.5">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-display text-sm font-bold text-[#20243A]">
                                    {rec.feature_name}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold capitalize ${REC_PRIORITY_BADGE[rec.priority]}`}
                                  >
                                    {rec.priority}
                                  </span>
                                  <span className="rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[10px] font-semibold text-[#4F6BED]">
                                    Triggered by: {rec.source_feature_name}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs text-[#475569]">
                                  <strong className="font-semibold text-[#20243A]">
                                    Why we recommend it:
                                  </strong>{' '}
                                  {rec.reason}
                                </p>
                                {rec.dependencies.length > 0 && (
                                  <p className="mt-1 text-[11px] text-[#475569]">
                                    <strong className="font-semibold text-[#20243A]">
                                      Dependencies:
                                    </strong>{' '}
                                    {rec.dependencies
                                      .map((d) => featureNameById[d] || d)
                                      .join(', ')}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onToggleFeature(rec.feature_id)}
                                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold shadow-sm transition ${
                                    isAdded
                                      ? 'bg-[#E7F6ED] text-[#399B70] ring-1 ring-[#399B70]/30'
                                      : 'bg-[#8064D8] text-white hover:bg-[#6E52C5]'
                                  }`}
                                >
                                  {isAdded ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      Selected
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                      Add Feature
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDismissRecommendation(rec.feature_id)}
                                  aria-label={`Hide ${rec.feature_name}`}
                                  className="rounded-lg p-1 text-[#475569] hover:bg-[#F6F7FB] hover:text-[#20243A]"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {recommendations.length > 3 && (
                        <div className="pt-0.5 text-center">
                          <button
                            type="button"
                            onClick={() => setShowAllRecs((v) => !v)}
                            className="rounded-full bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#8064D8] shadow-sm hover:bg-white"
                          >
                            {showAllRecs
                              ? 'Show fewer recommendations'
                              : `Show ${Math.min(recommendations.length, 12) - 3} more recommendations`}
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )}

          {/* Responsive Colorful Feature Cards Grid */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                {searchQuery
                  ? `Search Results (${visibleFeatures.length})`
                  : selectedCategory === 'RECOMMENDED_BLUEPRINT'
                    ? `${archetypeLabel} Features (${visibleFeatures.length})`
                    : selectedCategory === 'ALL'
                      ? `All Library Features (${visibleFeatures.length})`
                      : `${selectedCategory} (${visibleFeatures.length})`}
              </h3>
              {recommendLoading && (
                <span className="rounded-full bg-[#EAF0FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
                  Updating score...
                </span>
              )}
            </div>

            {visibleFeatures.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#EAECF2] bg-white p-8 text-center text-xs text-[#475569]">
                No features matched this filter. Try switching category or clearing your search query.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {visibleFeatures.map((feature) => (
                  <FeatureCard
                    key={feature.id}
                    feature={feature}
                    selected={selectedSet.has(feature.id)}
                    onToggleSelect={onToggleFeature}
                    onAddDependency={onToggleFeature}
                    featureNameById={featureNameById}
                    selectedSet={selectedSet}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Soft Blue Selected Features & Progress Panel */}
        <aside className="min-w-0 lg:col-span-3">
          <div className="space-y-4 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-[#4F6BED]/25 bg-gradient-to-b from-[#EAF0FF]/90 via-[#EAF0FF]/45 to-[#F1EBFF]/60 p-4 shadow-card">
              <div className="flex items-center justify-between border-b border-[#4F6BED]/15 pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#20243A]">
                    Selected Features
                  </h3>
                  <p className="text-[11px] text-[#475569]">Ready for project scope</p>
                </div>
                <span className="rounded-full bg-[#4F6BED] px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow-sm">
                  {totalSelected}
                </span>
              </div>

              {completeness && (
                <div className="mt-3.5 flex items-center gap-3 rounded-xl bg-white/90 p-3 shadow-sm">
                  <CircularProgressRing
                    percent={completeness.overall_percent}
                    size={58}
                    strokeWidth={6}
                    label="Scope"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-[#20243A]">
                      {completeness.overall_percent}% Complete
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#475569]">
                      {completeness.critical_missing.length > 0
                        ? `${completeness.critical_missing.length} critical missing`
                        : 'Core coverage strong'}
                    </p>
                  </div>
                </div>
              )}

              {totalSelected === 0 ? (
                <p className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-[#475569]">
                  Click <strong>Add Feature</strong> on any card to include it in your scope.
                </p>
              ) : (
                <ul className="thin-scroll mt-3.5 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                  {selectedFeatureIds.map((fid) => {
                    const f = featureById[fid];
                    const name = f?.name || fid;
                    const theme = f
                      ? CATEGORY_THEMES[categorizeFeatureForSidebar(f)]
                      : CATEGORY_THEMES['Other Features'];
                    return (
                      <li
                        key={fid}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2 text-xs shadow-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${theme.dotBg}`} />
                          <span className="truncate font-semibold text-[#20243A]">{name}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFeature(fid)}
                          aria-label={`Remove ${name}`}
                          className="shrink-0 rounded-md p-0.5 text-[#475569] hover:bg-[#FCEBF3] hover:text-[#9D2F61]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}

                  {customFeatures.map((cf) => (
                    <li
                      key={cf.id}
                      className="rounded-xl border border-[#8064D8]/30 bg-white px-2.5 py-2 text-xs shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[#20243A]">{cf.name}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveCustomFeature(cf.id)}
                          aria-label={`Remove custom feature ${cf.name}`}
                          className="shrink-0 rounded-md p-0.5 text-[#475569] hover:bg-[#FCEBF3] hover:text-[#9D2F61]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="mt-1 inline-block rounded-full bg-[#F1EBFF] px-2 py-0.5 text-[10px] font-semibold text-[#8064D8]">
                        Custom · {cf.category}
                      </span>
                      {cf.related_feature_ids.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {cf.related_feature_ids.slice(0, 3).map((relId) => {
                            const relName = featureNameById[relId] || relId;
                            const added = selectedSet.has(relId);
                            return (
                              <button
                                key={relId}
                                type="button"
                                onClick={() => !added && onToggleFeature(relId)}
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  added
                                    ? 'bg-[#E7F6ED] text-[#399B70]'
                                    : 'bg-[#F6F7FB] text-[#4F6BED] hover:bg-[#EAF0FF]'
                                }`}
                              >
                                {added ? relName : `+ ${relName}`}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {recommendations.length > 0 && (
                <div className="mt-4 border-t border-[#4F6BED]/15 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8064D8]">
                    Recommended Features
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {recommendations.slice(0, 3).map((rec) => (
                      <div
                        key={rec.feature_id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-[#20243A]">
                          {rec.feature_name}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFeature(rec.feature_id)}
                          className="shrink-0 rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F6BED] hover:bg-[#4F6BED] hover:text-white"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onContinueToSummary}
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] active:scale-[0.98]"
              >
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>
      </div>

      <CustomFeatureModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSubmit={onAddCustomFeature}
      />
    </div>
  );
}
