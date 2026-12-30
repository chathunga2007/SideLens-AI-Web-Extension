import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(onDismiss, toast.kind === 'error' ? 5000 : 2800);
    return () => window.clearTimeout(timeout);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const styles: Record<ToastKind, string> = {
    success:
      'border-emerald-300/35 bg-emerald-950/55 text-emerald-50 shadow-[0_12px_36px_rgba(0,0,0,0.45),0_0_24px_rgba(16,185,129,0.2)]',
    error:
      'border-rose-300/40 bg-rose-950/55 text-rose-50 shadow-[0_12px_36px_rgba(0,0,0,0.45),0_0_24px_rgba(244,63,94,0.22)]',
    info:
      'border-white/20 bg-slate-900/55 text-slate-50 shadow-[0_12px_36px_rgba(0,0,0,0.45),0_0_24px_rgba(var(--accent-a-rgb),0.18)]',
  };

  const Icon =
    toast.kind === 'success'
      ? CheckCircle2
      : toast.kind === 'error'
        ? AlertCircle
        : Info;

  const iconColor =
    toast.kind === 'success'
      ? 'text-emerald-400'
      : toast.kind === 'error'
        ? 'text-rose-400'
        : 'text-cyan-400';

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-center animate-fade-up">
      <div
        role="status"
        className={`pointer-events-auto flex w-full max-w-[380px] items-start gap-2 rounded-2xl border px-3 py-2.5 text-xs backdrop-blur-2xl [box-shadow:inset_0_1px_0_rgba(255,255,255,0.2)] ${styles[toast.kind]}`}
      >
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
        <p className="flex-1 leading-snug">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded p-0.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
