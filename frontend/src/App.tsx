import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "@/hooks/use-toast";
import { AppLayout } from "@/components/layout/AppLayout";
import { DashboardPage } from "@/pages/DashboardPage";
import { DiscoveryPage } from "@/pages/DiscoveryPage";
import { LeadsPage } from "@/pages/LeadsPage";
import { AiClassificationPage } from "@/pages/AiClassificationPage";
import { OutreachPage } from "@/pages/OutreachPage";
import { EmailValidationPage } from "@/pages/EmailValidationPage";
import { ImportExportPage } from "@/pages/ImportExportPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SettingsPage } from "@/pages/SettingsPage";

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/discovery" element={<DiscoveryPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/ai-classification" element={<AiClassificationPage />} />
            <Route path="/outreach" element={<OutreachPage />} />
            <Route path="/email-validation" element={<EmailValidationPage />} />
            <Route path="/import-export" element={<ImportExportPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;

