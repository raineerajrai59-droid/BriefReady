import { useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { DeliverableItem } from '../../types/analysis';

interface DeliverablesTabProps {
  deliverables: DeliverableItem[];
  onToggleComplete: (id: string) => void;
  onUpdateDeliverable: (id: string, updates: Partial<Pick<DeliverableItem, 'description' | 'notes'>>) => void;
  onRemoveOptional: (id: string) => void;
  onAddDeliverable: (name: string, description: string, group: DeliverableItem['group']) => void;
}

export function DeliverablesTab({
  deliverables,
  onToggleComplete,
  onUpdateDeliverable,
  onRemoveOptional,
  onAddDeliverable,
}: DeliverablesTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftDesc, setDraftDesc] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newGroup, setNewGroup] = useState<DeliverableItem['group']>('optional_suggestion');

  const groups: Array<{
    key: DeliverableItem['group'];
    title: string;
    subtitle: string;
    cardCls: string;
    badgeCls: string;
  }> = [
    {
      key: 'confirmed',
      title: 'Confirmed Deliverables',
      subtitle: 'Backed directly by verified phrases in the client request.',
      cardCls: 'border-[#399B70]/25 bg-[#E7F6ED]/45',
      badgeCls: 'bg-[#E7F6ED] text-[#399B70]',
    },
    {
      key: 'unresolved',
      title: 'Unresolved Deliverables',
      subtitle: 'Mentioned vaguely or missing critical scope details — clarify before committing.',
      cardCls: 'border-[#E99A42]/25 bg-[#FFF2E2]/50',
      badgeCls: 'bg-[#FFF2E2] text-[#C87922]',
    },
    {
      key: 'optional_suggestion',
      title: 'Optional Suggestions',
      subtitle: 'Helpful recommendations only — never presented as confirmed client commitments.',
      cardCls: 'border-[#8064D8]/25 bg-[#F1EBFF]/45',
      badgeCls: 'bg-[#F1EBFF] text-[#8064D8]',
    },
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddDeliverable(
      newName.trim(),
      newDesc.trim() || 'Added manually during review.',
      newGroup,
    );
    setNewName('');
    setNewDesc('');
  };

  return (
    <div className="space-y-5">
      {groups.map((grp) => {
        const items = deliverables.filter((d) => d.group === grp.key);
        return (
          <div key={grp.key} className={`rounded-2xl border p-4 ${grp.cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#20243A]">
                  {grp.title} ({items.length})
                </h3>
                <p className="text-xs text-[#73798C]">{grp.subtitle}</p>
              </div>
              <span className={`rounded-full bg-white px-3 py-0.5 text-xs font-semibold shadow-sm ${grp.badgeCls}`}>
                {grp.key === 'optional_suggestion' ? 'Optional' : grp.key}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="mt-2 text-xs text-[#73798C]">No items in this section.</p>
            ) : (
              <div className="mt-2 space-y-2.5">
                {items.map((d) => {
                  const isEditing = editingId === d.id;
                  return (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#EAECF2] bg-white p-3.5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-1 items-start gap-3">
                          <input
                            type="checkbox"
                            checked={d.completed}
                            onChange={() => onToggleComplete(d.id)}
                            aria-label={`Mark ${d.name} complete`}
                            className="mt-1 h-4 w-4 rounded accent-[#4F6BED]"
                          />

                          <div className="flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`text-sm font-semibold ${
                                  d.completed ? 'text-[#73798C] line-through' : 'text-[#20243A]'
                                }`}
                              >
                                {d.name}
                              </span>
                              {d.source_finding_id && (
                                <span className="font-mono text-[11px] text-[#73798C]">
                                  [{d.source_finding_id}]
                                </span>
                              )}
                              {d.user_edited && (
                                <span className="rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
                                  User-edited
                                </span>
                              )}
                            </div>

                            {isEditing ? (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={draftDesc}
                                  onChange={(e) => setDraftDesc(e.target.value)}
                                  className="w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-1.5 text-xs text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateDeliverable(d.id, { description: draftDesc.trim() });
                                      setEditingId(null);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-1 text-xs font-semibold text-white"
                                  >
                                    <Check className="h-3 w-3" /> Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-3 py-1 text-xs font-semibold text-[#73798C]"
                                  >
                                    <X className="h-3 w-3" /> Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-[#73798C]">{d.description}</p>
                            )}

                            <input
                              type="text"
                              placeholder="Add personal note..."
                              aria-label={`Personal notes for ${d.name}`}
                              value={d.notes}
                              onChange={(e) =>
                                onUpdateDeliverable(d.id, { notes: e.target.value })
                              }
                              className="w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-1.5 text-xs text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(d.id);
                                setDraftDesc(d.description);
                              }}
                              aria-label={`Edit description for ${d.name}`}
                              className="rounded-lg bg-[#F6F7FB] p-1.5 text-[#73798C] hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          {d.group === 'optional_suggestion' && (
                            <button
                              type="button"
                              onClick={() => onRemoveOptional(d.id)}
                              aria-label={`Remove optional deliverable ${d.name}`}
                              className="rounded-lg bg-[#F6F7FB] p-1.5 text-[#73798C] hover:bg-[#FCEBF3] hover:text-[#C24D81]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-dashed border-[#159D91]/35 bg-[#E4F7F3]/50 p-4"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#159D91]">
          Add Deliverable Item
        </p>
        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-12">
          <select
            aria-label="Deliverable category"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value as DeliverableItem['group'])}
            className="rounded-xl border border-[#EAECF2] bg-white px-2.5 py-2 text-xs font-semibold text-[#20243A] sm:col-span-3"
          >
            <option value="optional_suggestion">Optional Suggestion</option>
            <option value="unresolved">Unresolved</option>
            <option value="confirmed">Confirmed</option>
          </select>
          <input
            type="text"
            placeholder="Deliverable name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            placeholder="Short description..."
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            className="rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] placeholder:text-[#73798C] focus:border-[#4F6BED] focus:outline-none sm:col-span-4"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3F59D4] sm:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
