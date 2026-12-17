import { NavLink } from "react-router-dom";
import {
  BarChart3,
  BrainCircuit,
  Compass,
  Database,
  FileSpreadsheet,
  Globe2,
  LayoutDashboard,
  MailCheck,
  Send,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, group: "Core" },
  { to: "/discovery", label: "Buyer Discovery", icon: Compass, group: "Core" },
  { to: "/leads", label: "Lead CRM", icon: Database, group: "Core" },
  { to: "/ai-classification", label: "AI Classification", icon: BrainCircuit, group: "Intelligence" },
  { to: "/email-validation", label: "Email Validation", icon: MailCheck, group: "Intelligence" },
  { to: "/outreach", label: "Email Outreach", icon: Send, group: "Execution" },
  { to: "/import-export", label: "Import / Export", icon: FileSpreadsheet, group: "Execution" },
  { to: "/reports", label: "Reports & Analytics", icon: BarChart3, group: "Analytics" },
  { to: "/settings", label: "Settings & APIs", icon: Settings, group: "System" },
];

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const groups = ["Core", "Intelligence", "Execution", "Analytics", "System"];

  const content = (
    <div className="flex h-full flex-col bg-[#090E18] border-r border-slate-800/90 w-64">
      <div className="flex items-center justify-between px-4 h-14 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-600/20 border border-blue-500/30 text-blue-400">
            <Globe2 className="h-4 w-4" />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-xs font-semibold tracking-tight text-slate-100 truncate">
              Global Buyer Intelligence
            </div>
            <div className="text-[10px] text-slate-500 font-medium truncate">
              Export Discovery & Outreach
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groups.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group}>
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === "/"}
                      onClick={onCloseMobile}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                          isActive
                            ? "bg-blue-600/15 text-blue-300 border border-blue-500/25"
                            : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent"
                        )
                      }
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 p-3">
        <div className="rounded-md border border-slate-800 bg-[#0D1422] px-3 py-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Corridor Preset
            </span>
            <span className="text-[10px] font-mono text-blue-400">IN → US</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-0.5 truncate">
            Singing Bowls & Decor
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}

