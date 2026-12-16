import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../types/analysis';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      role="region"
      aria-label="Status notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const styleMap = {
            success: {
              border: 'border-[#399B70]/30',
              iconBg: 'bg-[#E7F6ED] text-[#399B70]',
              Icon: CheckCircle2,
            },
            warning: {
              border: 'border-[#E99A42]/30',
              iconBg: 'bg-[#FFF2E2] text-[#9A4D00]',
              Icon: AlertTriangle,
            },
            error: {
              border: 'border-[#D96B9B]/35',
              iconBg: 'bg-[#FCEBF3] text-[#9D2F61]',
              Icon: AlertCircle,
            },
            info: {
              border: 'border-[#4F6BED]/30',
              iconBg: 'bg-[#EAF0FF] text-[#4F6BED]',
              Icon: Info,
            },
          }[toast.tone];

          const Icon = styleMap.Icon;

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${styleMap.border} bg-white px-3.5 py-3 shadow-popover`}
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styleMap.iconBg}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#20243A]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#475569]">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1 text-[#475569] transition hover:bg-[#F6F7FB] hover:text-[#20243A]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
