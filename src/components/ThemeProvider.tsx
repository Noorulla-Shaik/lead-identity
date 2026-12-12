"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Info } from "lucide-react";

interface ToastMessage {
  id: number;
  title: string;
  description?: string;
  tone?: "success" | "info";
}

interface AppContextValue {
  showToast: (title: string, description?: string, tone?: "success" | "info") => void;
  reducedMotion: boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function subscribeReducedMotion(onStoreChange: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", onStoreChange);
  return () => mql.removeEventListener("change", onStoreChange);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );

  const showToast = useCallback(
    (title: string, description?: string, tone: "success" | "info" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  return (
    <AppContext.Provider value={{ showToast, reducedMotion }}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-xs flex-col gap-2 sm:right-8 sm:bottom-8 sm:max-w-sm"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto flex items-start gap-3 border border-[var(--rule-strong)] bg-[var(--bg-ivory)] px-4 py-3 shadow-[0_18px_45px_-16px_rgba(21,21,21,0.22)]"
            >
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[var(--orange)]">
                {toast.tone === "info" ? (
                  <Info className="h-3.5 w-3.5" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-[var(--ink-carbon)]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--ink-muted)]">
                    {toast.description}
                  </p>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside ThemeProvider");
  }
  return ctx;
}
