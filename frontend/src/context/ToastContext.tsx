import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { extractErrorInfo } from '../api/axiosClient';

export type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  type: ToastType;
  badge?: string;
  message: string;
}

interface ToastContextValue {
  showSuccess: (message: string, badge?: string) => void;
  showInfo: (message: string, badge?: string) => void;
  showError: (err: unknown, fallbackPrefix?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastType, message: string, badge?: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-4), { id, type, badge, message }]);
      window.setTimeout(() => removeToast(id), type === 'error' ? 7500 : 4500);
    },
    [removeToast]
  );

  const showSuccess = useCallback(
    (message: string, badge?: string) => pushToast('success', message, badge),
    [pushToast]
  );

  const showInfo = useCallback(
    (message: string, badge?: string) => pushToast('info', message, badge),
    [pushToast]
  );

  const showError = useCallback(
    (err: unknown, fallbackPrefix?: string) => {
      const info = extractErrorInfo(err);
      const msg = fallbackPrefix ? `${fallbackPrefix}: ${info.message}` : info.message;
      pushToast('error', msg, info.badge);
    },
    [pushToast]
  );

  return (
    <ToastContext.Provider value={{ showSuccess, showInfo, showError }}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-md flex-col gap-2.5">
        {toasts.map((t) => {
          const styles =
            t.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
              : t.type === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-950'
                : 'border-sky-300 bg-sky-50 text-sky-950';
          const badgeStyle =
            t.type === 'success'
              ? 'bg-emerald-700 text-white'
              : t.type === 'error'
                ? 'bg-rose-700 text-white'
                : 'bg-navy-800 text-white';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${styles}`}
            >
              <div className="mt-0.5 shrink-0">
                {t.type === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                {t.type === 'error' && <AlertCircle className="h-5 w-5 text-rose-600" />}
                {t.type === 'info' && <Info className="h-5 w-5 text-sky-600" />}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                {t.badge && (
                  <span
                    className={`mb-1 inline-block rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${badgeStyle}`}
                  >
                    {t.badge}
                  </span>
                )}
                <p className="leading-snug">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-black/5 hover:text-slate-800"
                aria-label="Đóng thông báo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast phải được sử dụng bên trong ToastProvider');
  return ctx;
}
