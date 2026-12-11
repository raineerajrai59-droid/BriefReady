import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  HelpCircle,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { AnswerStatus, ClarificationQuestion } from '../../types/analysis';
import { PriorityBadge } from '../../components/StatusBadge';
import { formatQuestionAnswerSummary } from '../../utils/briefSync';

interface InteractiveQuestionCardProps {
  question: ClarificationQuestion;
  index: number;
  totalVisible: number;
  allowReorder: boolean;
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
  onEditQuestionText: (id: string, text: string) => void;
  onDeleteQuestion: (id: string) => void;
  onMoveQuestion: (id: string, direction: 'up' | 'down') => void;
}

export function InteractiveQuestionCard({
  question: q,
  index,
  totalVisible,
  allowReorder,
  onSaveAnswer,
  onReopenQuestion,
  onEditQuestionText,
  onDeleteQuestion,
  onMoveQuestion,
}: InteractiveQuestionCardProps) {
  const [editingAnswer, setEditingAnswer] = useState(q.answer_status === 'unanswered');
  const [selected, setSelected] = useState<string[]>(q.selected_options || []);
  const [otherEnabled, setOtherEnabled] = useState(Boolean(q.custom_answer?.trim()));
  const [customText, setCustomText] = useState(q.custom_answer || '');
  const [notDecidedChoice, setNotDecidedChoice] = useState(q.answer_status === 'not_decided');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [editingText, setEditingText] = useState(false);
  const [draftQuestionText, setDraftQuestionText] = useState(q.question);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelected(q.selected_options || []);
    setCustomText(q.custom_answer || '');
    setOtherEnabled(Boolean(q.custom_answer?.trim()));
    setNotDecidedChoice(q.answer_status === 'not_decided');
    if (q.answer_status === 'unanswered') {
      setEditingAnswer(true);
    }
  }, [q.id, q.answer_status, q.selected_options, q.custom_answer]);

  const handleToggleOption = (option: string) => {
    setValidationError(null);
    setNotDecidedChoice(false);

    if (q.selection_mode === 'single') {
      setSelected([option]);
      setOtherEnabled(false);
      setCustomText('');
    } else {
      setSelected((prev) =>
        prev.includes(option) ? prev.filter((item) => item !== option) : [...prev, option],
      );
    }
  };

  const handleToggleOther = () => {
    setValidationError(null);
    setNotDecidedChoice(false);
    if (q.selection_mode === 'single') {
      setSelected([]);
      setOtherEnabled(true);
    } else {
      setOtherEnabled((prev) => {
        if (prev) setCustomText('');
        return !prev;
      });
    }
  };

  const handleChooseNotDecided = () => {
    setValidationError(null);
    if (q.selection_mode === 'single') {
      setSelected([]);
      setOtherEnabled(false);
      setCustomText('');
      setNotDecidedChoice(true);
    } else {
      setNotDecidedChoice((prev) => {
        const next = !prev;
        if (next) {
          setSelected([]);
          setOtherEnabled(false);
          setCustomText('');
        }
        return next;
      });
    }
  };

  const handleSave = () => {
    const trimmedCustom = otherEnabled ? customText.trim() : '';

    if (notDecidedChoice) {
      onSaveAnswer(q.id, {
        selected_options: [],
        custom_answer: '',
        not_decided: true,
        answer_status: 'not_decided',
      });
      setValidationError(null);
      setEditingAnswer(false);
      return;
    }

    if (otherEnabled && !trimmedCustom) {
      setValidationError("Please enter the client's custom answer or uncheck 'Other'.");
      return;
    }

    if (selected.length === 0 && !trimmedCustom) {
      setValidationError(
        "Please select at least one option, enter a custom answer, or choose 'Not decided yet'.",
      );
      return;
    }

    onSaveAnswer(q.id, {
      selected_options: selected,
      custom_answer: trimmedCustom,
      not_decided: false,
      answer_status: 'answered',
    });
    setValidationError(null);
    setEditingAnswer(false);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(q.question);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const savedSummary = formatQuestionAnswerSummary(q);
  const options = q.options || [];

  const statusPill = () => {
    if (q.answer_status === 'answered') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#399B70]/25 bg-[#E7F6ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#399B70]">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Answered
        </span>
      );
    }
    if (q.answer_status === 'not_decided') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#EAECF2] bg-[#F6F7FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#73798C]">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Not decided yet
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#E99A42]/30 bg-[#FFF2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#C87922]">
        <HelpCircle className="h-3 w-3 text-[#E99A42]" aria-hidden="true" />
        Needs Answer
      </span>
    );
  };

  return (
    <div
      className={`min-w-0 rounded-2xl border p-4 shadow-card transition ${
        q.answer_status === 'answered'
          ? 'border-[#399B70]/35 bg-[#E7F6ED]/25'
          : 'border-[#EAECF2] bg-white hover:border-[#4F6BED]/40'
      }`}
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {statusPill()}
            <PriorityBadge priority={q.priority} />
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                q.status_context === 'missing'
                  ? 'bg-[#FCEBF3] text-[#C24D81]'
                  : 'bg-[#FFF2E2] text-[#C87922]'
              }`}
            >
              {q.status_context === 'missing' ? 'Missing decision' : 'Unclear wording'}
            </span>
            <span className="text-xs font-semibold text-[#73798C]">· {q.related_topic}</span>
            {q.user_edited && (
              <span className="rounded-full bg-[#EAF0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F6BED]">
                User-edited
              </span>
            )}
          </div>

          {editingText ? (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                aria-label="Edit clarification question"
                value={draftQuestionText}
                onChange={(e) => setDraftQuestionText(e.target.value)}
                className="w-full rounded-xl border border-[#EAECF2] bg-[#F6F7FB] px-3 py-2 text-sm text-[#20243A] focus:border-[#4F6BED] focus:bg-white focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (draftQuestionText.trim()) {
                      onEditQuestionText(q.id, draftQuestionText.trim());
                      setEditingText(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#4F6BED] px-3 py-1 text-xs font-semibold text-white hover:bg-[#3F59D4]"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingText(false)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-3 py-1 text-xs font-semibold text-[#73798C]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <h4 className="font-display text-sm font-bold text-[#20243A] sm:text-[15px]">{q.question}</h4>
          )}

          {q.why_needed && (
            <p className="text-xs leading-relaxed text-[#73798C]">
              <strong className="font-semibold text-[#20243A]">Why this is needed:</strong>{' '}
              {q.why_needed}
            </p>
          )}

          {q.source_evidence_phrase && (
            <p className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E99A42]/30 bg-[#FFF2E2] px-2.5 py-1 text-xs text-[#20243A]">
              <span className="font-semibold text-[#C87922]">Original client phrase:</span>
              <span className="font-mono">&ldquo;{q.source_evidence_phrase}&rdquo;</span>
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy question: ${q.question}`}
            className="inline-flex items-center gap-1 rounded-lg border border-[#EAECF2] bg-[#F6F7FB] px-2 py-1 text-xs font-semibold text-[#20243A] hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-[#399B70]" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3 text-[#73798C]" aria-hidden="true" />
                Copy
              </>
            )}
          </button>

          {!editingText && (
            <button
              type="button"
              onClick={() => {
                setDraftQuestionText(q.question);
                setEditingText(true);
              }}
              aria-label="Edit question"
              className="inline-flex items-center gap-1 rounded-lg border border-[#EAECF2] bg-[#F6F7FB] px-2 py-1 text-xs font-semibold text-[#20243A] hover:bg-[#EAF0FF] hover:text-[#4F6BED]"
            >
              <Edit3 className="h-3 w-3 text-[#73798C]" aria-hidden="true" />
              Edit
            </button>
          )}

          {allowReorder && (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMoveQuestion(q.id, 'up')}
                aria-label="Move question up"
                className="rounded-lg border border-[#EAECF2] bg-[#F6F7FB] p-1 text-[#73798C] hover:text-[#4F6BED] disabled:opacity-40"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={index === totalVisible - 1}
                onClick={() => onMoveQuestion(q.id, 'down')}
                aria-label="Move question down"
                className="rounded-lg border border-[#EAECF2] bg-[#F6F7FB] p-1 text-[#73798C] hover:text-[#4F6BED] disabled:opacity-40"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onDeleteQuestion(q.id)}
            aria-label="Delete question"
            className="rounded-lg border border-[#EAECF2] bg-[#F6F7FB] p-1 text-[#73798C] hover:bg-[#FCEBF3] hover:text-[#C24D81]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {editingAnswer ? (
        <div className="mt-3 rounded-xl border border-[#EAECF2] bg-[#F6F7FB] p-3.5">
          <div className="mb-2">
            <span className="text-xs font-semibold text-[#20243A]">
              {q.selection_mode === 'multiple'
                ? 'Select all options that match the client’s preference:'
                : 'Select one option that matches the client’s preference:'}
            </span>
          </div>

          <div
            role={q.selection_mode === 'single' ? 'radiogroup' : 'group'}
            aria-label={`Options for ${q.related_topic}`}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {options.map((opt) => {
              const isChecked = selected.includes(opt);
              return (
                <label
                  key={opt}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    isChecked
                      ? 'border-[#4F6BED] bg-[#EAF0FF] text-[#4F6BED] shadow-sm'
                      : 'border-[#EAECF2] bg-white text-[#20243A] hover:border-[#4F6BED]/45'
                  }`}
                >
                  <input
                    type={q.selection_mode === 'single' ? 'radio' : 'checkbox'}
                    name={`q-${q.id}-choice`}
                    checked={isChecked}
                    onChange={() => handleToggleOption(opt)}
                    className="h-4 w-4 shrink-0 accent-[#4F6BED]"
                  />
                  <span className="min-w-0 break-words">{opt}</span>
                </label>
              );
            })}

            {q.allow_other && (
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  otherEnabled
                    ? 'border-[#8064D8] bg-[#F1EBFF] text-[#8064D8] shadow-sm'
                    : 'border-[#EAECF2] bg-white text-[#20243A] hover:border-[#8064D8]/45'
                }`}
              >
                <input
                  type={q.selection_mode === 'single' ? 'radio' : 'checkbox'}
                  name={`q-${q.id}-choice`}
                  checked={otherEnabled}
                  onChange={handleToggleOther}
                  className="h-4 w-4 shrink-0 accent-[#8064D8]"
                />
                <span>Other (custom preference)</span>
              </label>
            )}

            {q.allow_not_decided && (
              <label
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  notDecidedChoice
                    ? 'border-[#E99A42] bg-[#FFF2E2] text-[#C87922]'
                    : 'border-[#EAECF2] bg-white text-[#73798C] hover:border-[#E99A42]/45'
                }`}
              >
                <input
                  type={q.selection_mode === 'single' ? 'radio' : 'checkbox'}
                  name={`q-${q.id}-choice`}
                  checked={notDecidedChoice}
                  onChange={handleChooseNotDecided}
                  className="h-4 w-4 shrink-0 accent-[#E99A42]"
                />
                <span>Not decided yet</span>
              </label>
            )}
          </div>

          {otherEnabled && (
            <div className="mt-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-[#20243A]">
                  Custom answer for {q.related_topic}
                </span>
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => {
                    setCustomText(e.target.value);
                    setValidationError(null);
                  }}
                  placeholder="Enter client's custom requirement or date..."
                  className="mt-1 w-full rounded-xl border border-[#EAECF2] bg-white px-3 py-2 text-sm text-[#20243A] focus:border-[#4F6BED] focus:outline-none"
                />
              </label>
            </div>
          )}

          {validationError && (
            <div
              role="alert"
              className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-[#D96B9B]/35 bg-[#FCEBF3] px-3 py-1.5 text-xs font-medium text-[#C24D81]"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#4F6BED] px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#3F59D4]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Save Answer
            </button>

            {q.answer_status !== 'unanswered' && (
              <button
                type="button"
                onClick={() => {
                  setSelected(q.selected_options || []);
                  setCustomText(q.custom_answer || '');
                  setOtherEnabled(Boolean(q.custom_answer?.trim()));
                  setNotDecidedChoice(q.answer_status === 'not_decided');
                  setValidationError(null);
                  setEditingAnswer(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EAECF2] bg-white px-3 py-1.5 text-xs font-semibold text-[#73798C]"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-[#399B70]/25 bg-[#E7F6ED]/70 px-3.5 py-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#399B70]">
              {q.answer_status === 'not_decided' ? 'Status Saved' : 'Client Answer'}
            </p>
            {q.answer_status === 'not_decided' ? (
              <p className="mt-0.5 text-xs font-medium text-[#73798C]">
                Not decided yet — will remain marked &ldquo;To be confirmed&rdquo; in the brief.
              </p>
            ) : (
              <p className="mt-0.5 text-sm font-semibold text-[#20243A]">{savedSummary}</p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setEditingAnswer(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4F6BED] shadow-sm hover:bg-[#EAF0FF]"
            >
              <Edit3 className="h-3 w-3" aria-hidden="true" />
              Edit Answer
            </button>
            <button
              type="button"
              onClick={() => {
                onReopenQuestion(q.id);
                setSelected([]);
                setCustomText('');
                setOtherEnabled(false);
                setNotDecidedChoice(false);
                setEditingAnswer(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-[#73798C] shadow-sm hover:text-[#20243A]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reopen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
