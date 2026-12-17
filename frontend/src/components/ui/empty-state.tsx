import React from "react";
import { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-lg border border-dashed border-slate-800 bg-[#0A0F1A]/60">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/70 text-slate-400 mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h4 className="text-sm font-medium text-slate-200">{title}</h4>
      <p className="text-xs text-slate-400 max-w-md mt-1 leading-5">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

