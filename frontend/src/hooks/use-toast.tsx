import React, { createContext, useCallback, useContext, useState } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "default" | "success" | "error" | "warning";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    ({ title, description, variant = "default" }: Omit<ToastItem, "id">) => {
      const id = Math.random().toString(36).slice(2, 9);
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-xl backdrop-blur-md transition-all",
              item.variant === "success" && "bg-[#0F1E1A]/95 border-emerald-500/30 text-emerald-100",
              item.variant === "error" && "bg-[#1F1215]/95 border-rose-500/30 text-rose-100",
              item.variant === "warning" && "bg-[#1E1A10]/95 border-amber-500/30 text-amber-100",
              (!item.variant || item.variant === "default") &&
                "bg-[#131B2A]/95 border-slate-700/70 text-slate-100"
            )}
          >
            <div className="mt-0.5 shrink-0">
              {item.variant === "success" && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              {item.variant === "error" && <AlertCircle className="h-4 w-4 text-rose-400" />}
              {item.variant === "warning" && <AlertCircle className="h-4 w-4 text-amber-400" />}
              {(!item.variant || item.variant === "default") && (
                <Info className="h-4 w-4 text-blue-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-5">{item.title}</p>
              {item.description && (
                <p className="text-xs text-slate-300/90 mt-0.5 leading-4">{item.description}</p>
              )}
            </div>
            <button
              onClick={() => dismiss(item.id)}
              className="text-slate-400 hover:text-slate-200 transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return ctx;
}

