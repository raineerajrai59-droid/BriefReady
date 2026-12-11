import { FormEvent, useEffect, useState } from 'react';
import { Loader2, Plus, Sparkles, X } from 'lucide-react';
import { CATEGORY_THEMES, SIDEBAR_CATEGORIES, SidebarCategory } from './categoryMapping';

interface CustomFeatureModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string, category: SidebarCategory, description: string) => Promise<void>;
}

export function CustomFeatureModal({
  open,
  onClose,
  onSubmit,
}: CustomFeatureModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SidebarCategory>('AI & Automation');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const theme = CATEGORY_THEMES[category];
  const CatIcon = theme.icon;

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName || !trimmedDesc) {
      setError('Please enter both a feature name and description.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(trimmedName, category, trimmedDesc);
      setName('');
      setDescription('');
      setCategory('AI & Automation');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save custom feature.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-feature-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[#20243A]/30 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[#EAECF2] bg-white shadow-popover">
        <div className="flex items-start justify-between gap-3 border-b border-[#EAECF2] bg-gradient-to-r from-[#EAF0FF] via-[#F1EBFF]/80 to-[#E4F7F3]/80 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#8064D8] shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="custom-feature-modal-title"
                className="font-display text-base font-bold text-[#20243A]"
              >
                Add Custom Feature
              </h2>
              <p className="mt-0.5 text-xs text-[#73798C]">
                Add any custom capability not yet in the library. BriefReady will automatically infer dependencies and related features.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg bg-white/80 p-1.5 text-[#73798C] hover:bg-white hover:text-[#20243A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 p-5">
          <label className="block">
            <span className="block text-xs font-semibold text-[#20243A]">Feature Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Virtual Fitting Room with AR Size Estimator"
              maxLength={120}
              className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3.5 py-2.5 text-sm text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#20243A]">
              <span>Category</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ${theme.badgeBg} ${theme.badgeText}`}>
                <CatIcon className="h-3 w-3" aria-hidden="true" />
                {category}
              </span>
            </span>
            <select
              aria-label="Custom Feature Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as SidebarCategory)}
              className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3.5 py-2.5 text-sm font-medium text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
            >
              {SIDEBAR_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[#20243A]">
              Feature Description
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this capability enables for end users or admins..."
              maxLength={500}
              className="mt-1.5 w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3 text-sm text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs font-semibold text-[#C24D81]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#EAECF2] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#EAECF2] bg-white px-4 py-2 text-xs font-semibold text-[#73798C] hover:text-[#20243A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Analysing...
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Custom Feature
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
