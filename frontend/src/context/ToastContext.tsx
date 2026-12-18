import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  title: string;
  message?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (title: string, message?: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback(
    (title: string, message?: string, tone: ToastTone = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-2), { id, title, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="utt-card rounded-2xl p-3.5 flex items-start gap-3 text-xs shadow-xl"
            style={{
              borderColor:
                t.tone === 'success'
                  ? 'var(--s-ok-border)'
                  : t.tone === 'error'
                  ? 'var(--s-err-border)'
                  : 'var(--s-blue-border)',
            }}
          >
            {t.tone === 'success' && (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--s-ok-text)' }} />
            )}
            {t.tone === 'error' && (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--s-err-text)' }} />
            )}
            {t.tone === 'info' && (
              <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--s-blue-text)' }} />
            )}
            <div className="flex-1 min-w-0">
              <div className="font-semibold">{t.title}</div>
              {t.message && <div className="utt-muted mt-0.5 leading-relaxed">{t.message}</div>}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="utt-subtle hover:opacity-80 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
