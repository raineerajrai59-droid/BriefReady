import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, ChevronUp, GitBranch, Info, Plus } from 'lucide-react';
import { FeatureCatalogItem } from '../../types/analysis';
import { CATEGORY_THEMES, categorizeFeatureForSidebar } from './categoryMapping';

interface FeatureCardProps {
  feature: FeatureCatalogItem;
  selected: boolean;
  onToggleSelect: (featureId: string) => void;
  onAddDependency?: (featureId: string) => void;
  featureNameById: Record<string, string>;
  selectedSet: Set<string>;
}

const PRIORITY_STYLES: Record<FeatureCatalogItem['priority'], string> = {
  required: 'bg-[#FCEBF3] text-[#C24D81] border-[#D96B9B]/30',
  recommended: 'bg-[#FFF2E2] text-[#C87922] border-[#E99A42]/30',
  optional: 'bg-white/90 text-[#73798C] border-[#EAECF2]',
};

const PRIORITY_LABELS: Record<FeatureCatalogItem['priority'], string> = {
  required: 'Required',
  recommended: 'Recommended',
  optional: 'Optional',
};

const COMPLEXITY_LABELS: Record<FeatureCatalogItem['complexity'], string> = {
  low: 'Low complexity',
  medium: 'Medium complexity',
  high: 'High complexity',
};

export function FeatureCard({
  feature,
  selected,
  onToggleSelect,
  onAddDependency,
  featureNameById,
  selectedSet,
}: FeatureCardProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  const sidebarCat = categorizeFeatureForSidebar(feature);
  const theme = CATEGORY_THEMES[sidebarCat];
  const CategoryIcon = theme.icon;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16 }}
      className={`flex min-w-0 flex-col justify-between rounded-2xl border-2 p-4 transition-all duration-150 shadow-card hover:shadow-cardHover ${
        selected ? theme.selectedBg : `${theme.cardBg}`
      }`}
    >
      <div className="min-w-0">
        {/* Top Row: Colored Icon Container + Category Label + Priority / Advanced Badges */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${
                selected ? theme.iconBg : 'bg-white'
              } ${theme.iconText}`}
            >
              <CategoryIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span
              className={`truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                selected ? `${theme.badgeBg} ${theme.badgeText}` : `bg-white/90 ${theme.badgeText}`
              }`}
            >
              {sidebarCat}
            </span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            {feature.level === 'advanced' && (
              <span className="rounded-full border border-[#8064D8]/30 bg-[#F1EBFF] px-2 py-0.5 text-[10px] font-bold text-[#8064D8]">
                Advanced
              </span>
            )}
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${PRIORITY_STYLES[feature.priority]}`}
            >
              {PRIORITY_LABELS[feature.priority]}
            </span>
          </div>
        </div>

        {/* Title & Short Description */}
        <h4 className="mt-3 font-display text-[15px] font-bold leading-snug text-[#20243A]">
          {feature.name}
        </h4>
        <p className="mt-1 text-xs leading-relaxed text-[#73798C]">
          {feature.description}
        </p>

        {/* Metadata strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#73798C]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{COMPLEXITY_LABELS[feature.complexity]}</span>
            <span>·</span>
            <span className="font-mono font-semibold text-[#20243A]">~{feature.effort_days}d</span>
            {feature.recommended_next.length > 0 && (
              <>
                <span>·</span>
                <span className={`inline-flex items-center gap-1 font-semibold ${theme.iconText}`}>
                  <GitBranch className="h-3 w-3" aria-hidden="true" />
                  {feature.recommended_next.length} next
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-expanded={infoOpen}
            className={`inline-flex items-center gap-1 text-[11px] font-semibold hover:underline ${theme.iconText}`}
          >
            <Info className="h-3 w-3" aria-hidden="true" />
            More info
            {infoOpen ? (
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Smooth Expandable Details */}
        <AnimatePresence initial={false}>
          {infoOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-2 rounded-xl border border-[#EAECF2] bg-white p-3 text-xs shadow-sm">
                <div>
                  <p className="font-semibold text-[#20243A]">Why this feature is useful</p>
                  <p className="mt-0.5 leading-relaxed text-[#73798C]">{feature.why_useful}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#20243A]">Real-world example</p>
                  <p className="mt-0.5 leading-relaxed text-[#73798C]">
                    {feature.real_world_example}
                  </p>
                </div>
                {feature.dependencies.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="font-semibold text-[#20243A]">Dependencies:</span>
                    {feature.dependencies.map((depId) => {
                      const depName = featureNameById[depId] || depId;
                      const met = selectedSet.has(depId);
                      return met ? (
                        <span
                          key={depId}
                          className="rounded-full border border-[#399B70]/25 bg-[#E7F6ED] px-2 py-0.5 text-[11px] font-semibold text-[#399B70]"
                        >
                          {depName}
                        </span>
                      ) : (
                        <button
                          key={depId}
                          type="button"
                          onClick={() => onAddDependency?.(depId)}
                          className="inline-flex items-center gap-0.5 rounded-full border border-[#E99A42]/35 bg-[#FFF2E2] px-2 py-0.5 text-[11px] font-semibold text-[#C87922] hover:bg-[#E99A42] hover:text-white"
                        >
                          <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                          {depName}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Interactive Selection Button */}
      <div className="mt-4 pt-2">
        <button
          type="button"
          onClick={() => onToggleSelect(feature.id)}
          aria-pressed={selected}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition active:scale-[0.98] ${
            selected ? theme.selectedBtn : theme.addBtn
          }`}
        >
          {selected ? (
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
      </div>
    </motion.div>
  );
}
