import React from "react";

interface PayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  payload?: { color?: string };
}

export function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: PayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#0B111E]/95 px-3 py-2 text-xs shadow-xl backdrop-blur-md">
      {label && (
        <div className="mb-1.5 border-b border-slate-800 pb-1 text-[11px] font-semibold text-slate-200">
          {label}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const swatch = entry.color || entry.payload?.color || "#3B82F6";
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-300">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: swatch }}
                />
                {entry.name}
              </span>
              <span className="font-mono text-[11px] font-semibold text-slate-100 tabular-nums">
                {entry.value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

