import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { UserSettingsData } from "@/types";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settings, setSettings] = useState<UserSettingsData | null>(null);

  useEffect(() => {
    api
      .getSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  return (
    <div className="flex min-h-screen bg-[#080C14] text-slate-100">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex flex-1 flex-col min-w-0">
        <TopBar onOpenMobileMenu={() => setMobileOpen(true)} settings={settings} />
        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

