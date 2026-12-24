'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export type ToastMessage = { type: 'success' | 'error'; text: string } | null;

interface ToastProps {
  message: ToastMessage;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Fixed bottom-right toast so success/error feedback is always visible
 * regardless of scroll position.
 */
export default function Toast({ message, onDismiss, durationMs = 5500 }: ToastProps) {
  useEffect(() => {
    if (!message || message.type === 'error') return;
    const id = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(id);
  }, [message, onDismiss, durationMs]);

  if (!message) return null;

  const isSuccess = message.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[100] max-w-md w-[calc(100vw-2.5rem)] bg-[#060a08]/95 backdrop-blur-xl border shadow-[0_20px_60px_rgba(0,0,0,0.65)] p-4 flex items-start gap-3 ${
        isSuccess
          ? 'border-emerald-400/70 text-emerald-100'
          : 'border-red-400/70 text-red-100'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
      )}
      <div className="flex-1 min-w-0">
        <div
          className={`font-mono text-[10px] uppercase tracking-[0.18em] mb-0.5 ${
            isSuccess ? 'text-emerald-300' : 'text-red-300'
          }`}
        >
          {isSuccess ? 'Done' : 'Action needed'}
        </div>
        <p className="text-sm leading-snug text-white">{message.text}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-neutral-400 hover:text-white shrink-0 p-0.5 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
