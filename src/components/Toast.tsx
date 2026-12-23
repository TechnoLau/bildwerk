import { AlertTriangle, Check } from 'lucide-react';
import type { ToastMessage } from '../types';

export function Toast({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;
  return (
    <div
      className={`toast${toast.tone === 'error' ? ' toast-error' : ''}`}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      {toast.tone === 'error' ? (
        <AlertTriangle size={16} aria-hidden="true" />
      ) : (
        <Check size={16} aria-hidden="true" />
      )}
      <span>{toast.message}</span>
    </div>
  );
}
