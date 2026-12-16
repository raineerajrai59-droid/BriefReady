import { useState } from 'react';
import { Check, Copy, FileCheck2, Loader2, Plus, Sparkles } from 'lucide-react';
import {
  AnswerStatus,
  ClarificationQuestion,
  PriorityLevel,
  SelectionMode,
} from '../../types/analysis';
import { formatQuestionsAsText } from '../../utils/briefSync';
import { InteractiveQuestionCard } from './InteractiveQuestionCard';

interface QuestionsTabProps {
  questions: ClarificationQuestion[];
  onSaveAnswer: (
    id: string,
    payload: {
      selected_options: string[];
      custom_answer: string;
      not_decided: boolean;
      answer_status: AnswerStatus;
    },
  ) => void;
  onReopenQuestion: (id: string) => void;
  onEditQuestion: (id: string, text: string) => void;
  onDeleteQuestion: (id: string) => void;
  onMoveQuestion: (id: string, direction: 'up' | 'down') => void;
  onAddQuestion: (
    priority: PriorityLevel,
    topic: string,
    question: string,
    options?: string[],
    selectionMode?: SelectionMode,
  ) => void;
  onGenerateFinalBrief: () => void;
  generatingBrief: boolean;
  onOpenQuestionsStudio?: () => void;
}

type QuestionViewFilter = 'all' | 'needs_answer' | 'missing' | 'unclear' | 'answered';

export function QuestionsTab({
  questions,
  onSaveAnswer,
  onReopenQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onMoveQuestion,
  onAddQuestion,
  onGenerateFinalBrief,
  generatingBrief,
  onOpenQuestionsStudio,
}: QuestionsTabProps) {
  const [viewFilter, setViewFilter] = useState<QuestionViewFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [copiedAll, setCopiedAll] = useState(false);

  const [newPriority, setNewPriority] = useState<PriorityLevel>('MEDIUM');
  const [newTopic, setNewTopic] = useState('');
  const [newQuestion, setNewQuestion] = useState('');
  const [newOptionsText, setNewOptionsText] = useState('');

  const filteredByView = questions.filter((q) => {
    if (viewFilter === 'needs_answer') return q.answer_status !== 'answered';
    if (viewFilter === 'missing') return q.status_context === 'missing';
    if (viewFilter === 'unclear') return q.status_context === 'unclear';
    if (viewFilter === 'answered') return q.answer_status === 'answered';
    return true;
  });

  const visible =
    priorityFilter === 'ALL'
      ? filteredByView
      : filteredByView.filter((q) => q.priority === priorityFilter);

  const copyAll = async () => {
    await navigator.clipboard.writeText(formatQuestionsAsText(questions));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1800);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const parsedOptions = newOptionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onAddQuestion(
      newPriority,
      newTopic.trim() || 'Custom Clarification',
      newQuestion.trim(),
      parsedOptions,
      parsedOptions.length > 1 ? 'multiple' : 'single',
    );
    setNewTopic('');
    setNewQuestion('');
    setNewOptionsText('');
  };

  const counts = {
    all: questions.length,
    needs_answer: questions.filter((q) => q.answer_status !== 'answered').length,
    missing: questions.filter((q) => q.status_context === 'missing').length,
    unclear: questions.filter((q) => q.status_context === 'unclear').length,
    answered: questions.filter((q) => q.answer_status === 'answered').length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 border-b border-[#EAECF2] pb-4 lg:flex-row lg:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter questions by clarification state">
            {(
              [
                ['all', 'All'],
                ['needs_answer', 'Needs Answer'],
                ['missing', 'Missing'],
                ['unclear', 'Unclear'],
                ['answered', 'Answered'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setViewFilter(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  viewFilter === key
                    ? 'border-[#4F6BED] bg-[#4F6BED] text-white'
                    : 'border-[#EAECF2] bg-[#F6F7FB] text-[#475569] hover:bg-[#EAF0FF] hover:text-[#4F6BED]'
                }`}
              >
                {label} ({counts[key]})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter questions by priority">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((p) => {
              const count =
                p === 'ALL'
                  ? filteredByView.length
                  : filteredByView.filter((q) => q.priority === p).length;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    priorityFilter === p
                      ? 'border-[#8064D8] bg-[#8064D8] text-white'
                      : 'border-[#EAECF2] bg-white text-[#475569] hover:border-[#8064D8]/40 hover:text-[#8064D8]'
                  }`}
                >
                  {p} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3.5 py-2 text-xs font-semibold text-[#20243A] hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#399B70]" aria-hidden="true" />
                Copied All Questions
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#4F6BED]" aria-hidden="true" />
                Copy All Questions
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onGenerateFinalBrief}
            disabled={generatingBrief}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#3F59D4] disabled:opacity-60"
          >
            {generatingBrief ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Generating...
              </>
            ) : (
              <>
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                Generate Final Project Brief
              </>
            )}
          </button>

          {onOpenQuestionsStudio && (
            <button
              type="button"
              onClick={onOpenQuestionsStudio}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#6D4AFF] bg-[#F4F1FF] px-3.5 py-2 text-xs font-semibold text-[#5B35F5] hover:bg-violet-100"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              AI Studio &amp; Share Link
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl border border-[#EAECF2] bg-[#F6F7FB] p-6 text-center text-sm text-[#475569]">
          No clarification questions match the current filter.
        </div>
      ) : (
        <div className="space-y-3.5">
          {visible.map((q, index) => (
            <InteractiveQuestionCard
              key={q.id}
              question={q}
              index={index}
              totalVisible={visible.length}
              allowReorder={viewFilter === 'all' && priorityFilter === 'ALL'}
              onSaveAnswer={onSaveAnswer}
              onReopenQuestion={onReopenQuestion}
              onEditQuestionText={onEditQuestion}
              onDeleteQuestion={onDeleteQuestion}
              onMoveQuestion={onMoveQuestion}
            />
          ))}
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-dashed border-[#8064D8]/35 bg-[#F1EBFF]/55 p-4"
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#8064D8]">
          Add Custom Clarification Question
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <select
            aria-label="New question priority"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as PriorityLevel)}
            className="min-w-0 rounded-xl border border-[#EAECF2] bg-white px-2.5 py-2 text-xs font-semibold text-[#20243A] sm:col-span-2"
          >
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
          <input
            type="text"
            placeholder="Topic (e.g. Hosting)"
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            className="min-w-0 rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] placeholder:text-[#475569] focus:border-[#4F6BED] focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            placeholder="Write a short, polite client question..."
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            className="min-w-0 rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] placeholder:text-[#475569] focus:border-[#4F6BED] focus:outline-none sm:col-span-4"
          />
          <input
            type="text"
            placeholder="Options (comma-separated)"
            value={newOptionsText}
            onChange={(e) => setNewOptionsText(e.target.value)}
            className="min-w-0 rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] placeholder:text-[#475569] focus:border-[#4F6BED] focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3F59D4] sm:col-span-1"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
