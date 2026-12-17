import { useEffect, useState } from "react";
import { CheckCircle2, Database, KeyRound, Mail, Save, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { UserSettingsData } from "@/types";

export function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<UserSettingsData | null>(null);
  const [saving, setSaving] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [exporterCountry, setExporterCountry] = useState("India");
  const [defaultProduct, setDefaultProduct] = useState("");
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");

  const loadSettings = async () => {
    try {
      const s = await api.getSettings();
      setSettings(s);
      setCompanyName(s.company_name);
      setExporterCountry(s.exporter_country);
      setDefaultProduct(s.default_product);
      setSenderName(s.sender_name);
      setSenderEmail(s.sender_email);
    } catch {
      toast({ title: "Failed to load settings", variant: "error" });
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await api.updateSettings({
        company_name: companyName,
        exporter_country: exporterCountry,
        default_product: defaultProduct,
        sender_name: senderName,
        sender_email: senderEmail,
      });
      setSettings(updated);
      toast({ title: "Exporter profile saved", variant: "success" });
    } catch {
      toast({ title: "Could not save settings", variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Exporter Profile & Outreach Identity</CardTitle>
            <CardDescription>
              Used as default personalization variables across Buyer Discovery and Email Outreach
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <Label>Exporter Company Name</Label>
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
            <div>
              <Label>Origin / Export Country</Label>
              <Input value={exporterCountry} onChange={(e) => setExporterCountry(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Label>Default Export Product Category</Label>
              <Input value={defaultProduct} onChange={(e) => setDefaultProduct(e.target.value)} />
            </div>
            <div>
              <Label>Sender Name</Label>
              <Input value={senderName} onChange={(e) => setSenderName(e.target.value)} />
            </div>
            <div>
              <Label>Sender Email (Demo / Fallback Identity)</Label>
              <Input value={senderEmail} onChange={(e) => setSenderEmail(e.target.value)} />
            </div>
          </div>

          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save Exporter Settings"}
          </Button>
        </CardContent>
      </Card>

      {settings && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>External Integrations & Environment Readiness</CardTitle>
              <CardDescription>
                API keys are strictly read server-side from environment variables and never exposed to the browser
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5">
              <div className="flex items-start gap-3">
                <Sparkles className="h-4 w-4 text-blue-400 mt-0.5" />
                <div>
                  <div className="font-medium text-slate-100">Google Gemini AI Classification</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Set <code className="text-blue-300">GEMINI_API_KEY</code> in backend environment. Automatically falls back to deterministic export scorer when absent.
                  </p>
                </div>
              </div>
              <Badge variant={settings.gemini_configured ? "emerald" : "amber"}>
                {settings.gemini_configured ? "Configured" : "Fallback Active"}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5">
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-blue-400 mt-0.5" />
                <div>
                  <div className="font-medium text-slate-100">Gmail API OAuth2 Dispatch</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Set <code className="text-blue-300">GMAIL_CLIENT_ID</code> &{" "}
                    <code className="text-blue-300">GMAIL_CLIENT_SECRET</code> to authorize live Gmail sending with PDF attachments.
                  </p>
                </div>
              </div>
              <Badge variant={settings.gmail_connected ? "emerald" : settings.gmail_oauth_configured ? "blue" : "muted"}>
                {settings.gmail_connected
                  ? "Connected"
                  : settings.gmail_oauth_configured
                    ? "Credentials Ready"
                    : "Demo Mode"}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5">
              <div className="flex items-start gap-3">
                <Database className="h-4 w-4 text-emerald-400 mt-0.5" />
                <div>
                  <div className="font-medium text-slate-100">Relational Database Engine</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Running SQLAlchemy on <strong className="uppercase">{settings.database_dialect}</strong>. Switch to PostgreSQL anytime via <code className="text-blue-300">DATABASE_URL</code>.
                  </p>
                </div>
              </div>
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" /> {settings.database_dialect.toUpperCase()}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5">
              <div className="flex items-start gap-3">
                <KeyRound className="h-4 w-4 text-slate-400 mt-0.5" />
                <div>
                  <div className="font-medium text-slate-100">Pluggable Buyer Discovery APIs</div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Optional adapters for Apollo.io, Google Places, and ImportYeti remain explicitly disabled until API keys are supplied.
                  </p>
                </div>
              </div>
              <Badge variant="muted">Modular Adapters</Badge>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

