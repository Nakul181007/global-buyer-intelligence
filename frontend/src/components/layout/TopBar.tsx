import { useState } from "react";
import { Menu, Sparkles, Mail, Database, Search } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NAV_ITEMS } from "./Sidebar";
import type { UserSettingsData } from "@/types";

export function TopBar({
  onOpenMobileMenu,
  settings,
}: {
  onOpenMobileMenu: () => void;
  settings: UserSettingsData | null;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [quickSearch, setQuickSearch] = useState("");

  const currentNav = NAV_ITEMS.find((item) =>
    item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to)
  );

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/leads?search=${encodeURIComponent(q)}` : "/leads");
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-800/80 bg-[#080C14]/90 px-4 lg:px-6 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-slate-100 truncate">
            {currentNav?.label ?? "Global Buyer Intelligence"}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <form onSubmit={handleQuickSearch} className="hidden sm:block relative w-48 lg:w-64">
          <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <Input
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder="Quick search CRM leads..."
            className="pl-8 h-8 text-xs bg-[#0E1420]"
          />
        </form>

        {settings && (
          <div className="hidden xl:flex items-center gap-1.5">
            <Badge
              variant={settings.gemini_configured ? "emerald" : "amber"}
              className="cursor-pointer"
              onClick={() => navigate("/settings")}
              title="AI Classification Provider Status"
            >
              <Sparkles className="h-3 w-3" />
              {settings.gemini_configured ? "Gemini AI Active" : "AI Fallback Mode"}
            </Badge>
            <Badge
              variant={settings.gmail_connected ? "emerald" : "muted"}
              className="cursor-pointer"
              onClick={() => navigate("/settings")}
              title="Gmail OAuth2 Integration Status"
            >
              <Mail className="h-3 w-3" />
              {settings.gmail_connected ? "Gmail OAuth Connected" : "Outreach Demo Mode"}
            </Badge>
            <Badge variant="blue" className="tabular-nums">
              <Database className="h-3 w-3" />
              {settings.demo_leads_count} Demo / {settings.total_leads_count} Total
            </Badge>
          </div>
        )}

        <Button size="sm" variant="secondary" onClick={() => navigate("/discovery")}>
          Discover Buyers
        </Button>
      </div>
    </header>
  );
}

