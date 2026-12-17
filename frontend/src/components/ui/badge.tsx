import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium tracking-tight border",
  {
    variants: {
      variant: {
        default: "bg-slate-800/80 text-slate-200 border-slate-700/70",
        blue: "bg-blue-500/10 text-blue-300 border-blue-500/25",
        emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
        amber: "bg-amber-500/10 text-amber-300 border-amber-500/25",
        rose: "bg-rose-500/10 text-rose-300 border-rose-500/25",
        indigo: "bg-indigo-500/10 text-indigo-300 border-indigo-500/25",
        muted: "bg-slate-900/70 text-slate-400 border-slate-800",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

