import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../Icon';
import { HUE, type Hue } from './hues';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
  /** Visual only: the caller already announces this to screen readers (e.g. a form's own status line). */
  silent?: boolean;
  leaving?: boolean;
}

const KIND: Record<ToastKind, { hue: Hue; icon: IconName; label: string }> = {
  success: { hue: 'success', icon: 'check', label: 'Success' },
  info: { hue: 'info', icon: 'info', label: 'Information' },
  warning: { hue: 'warning', icon: 'alert', label: 'Warning' },
  error: { hue: 'danger', icon: 'alert', label: 'Error' },
};

const SHOW_MS = 4000;
const LEAVE_MS = 200;
const MAX_TOASTS = 3;

type Notify = (kind: ToastKind, title: string, options?: { description?: string; silent?: boolean }) => void;
const ToastContext = createContext<Notify>(() => {});

/** `const toast = useToast(); toast('success', 'Marked as learned')`. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((ts) => ts.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), LEAVE_MS);
  }, []);

  const notify = useCallback<Notify>(
    (kind, title, options = {}) => {
      const id = nextId.current++;
      setToasts((ts) => [...ts.slice(-(MAX_TOASTS - 1)), { id, kind, title, ...options }]);
      setTimeout(() => dismiss(id), SHOW_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => notify, [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Above the mobile tab bar; bottom-right on desktop. The region is polite: toasts confirm, they don't interrupt.
          Items carry no status role of their own, so pages keep a single status line; errors are alerts. */}
      <div
        aria-live="polite"
        aria-label="Notifications"
        role="region"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar-h)+1rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 sm:right-6 sm:left-auto sm:items-end"
      >
        {toasts.map((t) => {
          const k = KIND[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : undefined}
              aria-hidden={t.silent || undefined}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-lg transition-[opacity,transform] duration-200 ease-(--ease-out-soft) ${
                t.leaving ? 'translate-y-2 opacity-0' : 'animate-toast-in'
              }`}
            >
              <span aria-hidden="true" className={`flex size-8 shrink-0 items-center justify-center rounded-full ${HUE[k.hue].soft} ${HUE[k.hue].icon}`}>
                <Icon name={k.icon} className={`size-4.5 ${t.kind === 'success' ? 'check-draw' : ''}`} />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <p className="text-sm font-semibold text-fg">
                  <span className="sr-only">{k.label}: </span>
                  {t.title}
                </p>
                {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                tabIndex={t.silent ? -1 : undefined}
                aria-label="Dismiss notification"
                className="-m-1 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-fg"
              >
                <Icon name="x" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
