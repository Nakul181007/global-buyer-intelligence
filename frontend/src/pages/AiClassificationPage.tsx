import { useEffect, useState } from "react";
import { BrainCircuit, CheckCircle2, Play, Sparkles, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScoreBadge } from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { AIClassificationResult, Lead } from "@/types";

export function AiClassificationPage() {
  const { toast } = useToast();
  const [aiStatus, setAiStatus] = useState<{
    gemini_configured: boolean;
    provider_mode: string;
    model_name: string;
    notice: string;
  } | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [history, setHistory] = useState<AIClassificationResult[]>([]);

  // Single Lead / Sandbox state
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [exportProduct, setExportProduct] = useState("Hand-Hammered Singing Bowls & Wellness Decor");
  const [targetMarket, setTargetMarket] = useState("United States");
  const [customCompany, setCustomCompany] = useState("");
  const [customWebsite, setCustomWebsite] = useState("");
  const [customIndustry, setCustomIndustry] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [singleResult, setSingleResult] = useState<AIClassificationResult | null>(null);
  const [runningSingle, setRunningSingle] = useState(false);

  // Bulk state
  const [bulkSelected, setBulkSelected] = useState<Record<number, boolean>>({});
  const [runningBulk, setRunningBulk] = useState(false);

  const loadAll = async () => {
    try {
      const [statusRes, leadsRes, histRes] = await Promise.all([
        api.getAiStatus(),
        api.listLeads({ page: 1, page_size: 100 }),
        api.getAiHistory(),
      ]);
      setAiStatus(statusRes);
      setLeads(leadsRes.items);
      setHistory(histRes);
      if (leadsRes.items.length > 0 && !selectedLeadId) {
        setSelectedLeadId(String(leadsRes.items[0].id));
      }
    } catch {
      toast({ title: "Failed to load AI classification workspace", variant: "error" });
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRunSingle = async () => {
    setRunningSingle(true);
    try {
      const useDbLead = selectedLeadId !== "custom" && selectedLeadId !== "";
      const res = await api.classifyLead({
        lead_id: useDbLead ? Number(selectedLeadId) : undefined,
        export_product: exportProduct,
        target_market: targetMarket,
        company_name: useDbLead ? undefined : customCompany || "Sample Wellness Prospect",
        website: useDbLead ? undefined : customWebsite || undefined,
        industry: useDbLead ? undefined : customIndustry || undefined,
        notes: useDbLead ? undefined : customNotes || undefined,
        save_to_lead: useDbLead,
      });
      setSingleResult(res);
      toast({
        title: "AI Classification Complete",
        description: `Score: ${res.relevance_score}/100 • Category: ${res.buyer_category}`,
        variant: "success",
      });
      loadAll();
    } catch {
      toast({ title: "Classification request failed", variant: "error" });
    } finally {
      setRunningSingle(false);
    }
  };

  const handleRunBulk = async (idsToClassify?: number[]) => {
    const ids =
      idsToClassify ??
      Object.entries(bulkSelected)
        .filter(([, checked]) => checked)
        .map(([id]) => Number(id));
    if (ids.length === 0) {
      toast({ title: "Select at least one lead for bulk classification", variant: "warning" });
      return;
    }
    setRunningBulk(true);
    try {
      const res = await api.classifyBulk({
        lead_ids: ids,
        export_product: exportProduct,
        target_market: targetMarket,
      });
      toast({
        title: "Bulk AI Classification Complete",
        description: `Classified ${res.length} buyer lead(s).`,
        variant: "success",
      });
      setBulkSelected({});
      loadAll();
    } catch {
      toast({ title: "Bulk classification failed", variant: "error" });
    } finally {
      setRunningBulk(false);
    }
  };

  const unclassifiedLeads = leads.filter((l) => !l.ai_classification);

  return (
    <div className="space-y-5">
      {/* Provider Status Banner */}
      {aiStatus && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            aiStatus.gemini_configured
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
              : "border-amber-500/30 bg-amber-500/10 text-amber-100"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0" />
            <div>
              <strong>
                {aiStatus.gemini_configured
                  ? `Gemini AI Active (${aiStatus.model_name})`
                  : "Rule-Based Fallback Mode Active (No GEMINI_API_KEY configured)"}
              </strong>
              <p className="text-[11px] opacity-90 mt-0.5">{aiStatus.notice}</p>
            </div>
          </div>
          <Badge variant={aiStatus.gemini_configured ? "emerald" : "amber"}>
            {aiStatus.provider_mode}
          </Badge>
        </div>
      )}

      <Tabs defaultValue="single" className="space-y-4">
        <TabsList>
          <TabsTrigger value="single">Single Lead Analyzer</TabsTrigger>
          <TabsTrigger value="bulk">Bulk Classification ({leads.length})</TabsTrigger>
          <TabsTrigger value="history">Classification History ({history.length})</TabsTrigger>
        </TabsList>

        {/* Single Lead Analyzer */}
        <TabsContent value="single" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Prospect Qualification Input</CardTitle>
                <CardDescription>
                  Select an existing CRM lead or evaluate custom prospect information
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3.5">
              <div>
                <Label>Select Target Lead (or Custom Input)</Label>
                <SelectNative
                  value={selectedLeadId}
                  onChange={(e) => setSelectedLeadId(e.target.value)}
                >
                  {leads.map((l) => (
                    <option key={l.id} value={String(l.id)}>
                      {l.company_name} — {l.city || l.country} ({l.ai_classification || "Unclassified"})
                    </option>
                  ))}
                  <option value="custom">+ Evaluate Custom Unsaved Prospect</option>
                </SelectNative>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Export Product</Label>
                  <Input
                    value={exportProduct}
                    onChange={(e) => setExportProduct(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Target Market</Label>
                  <Input
                    value={targetMarket}
                    onChange={(e) => setTargetMarket(e.target.value)}
                  />
                </div>
              </div>

              {selectedLeadId === "custom" && (
                <div className="space-y-3 rounded-lg border border-slate-800 bg-[#0A0F1A] p-3">
                  <div>
                    <Label>Company Name *</Label>
                    <Input
                      value={customCompany}
                      onChange={(e) => setCustomCompany(e.target.value)}
                      placeholder="e.g. Sedona Sound Healing Studio"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Website</Label>
                      <Input
                        value={customWebsite}
                        onChange={(e) => setCustomWebsite(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <Label>Industry</Label>
                      <Input
                        value={customIndustry}
                        onChange={(e) => setCustomIndustry(e.target.value)}
                        placeholder="Wellness / Home Decor"
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Company Bio / Research Notes</Label>
                    <Textarea
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      rows={3}
                      placeholder="Paste LinkedIn about section or website product description..."
                    />
                  </div>
                </div>
              )}

              <Button onClick={handleRunSingle} disabled={runningSingle} className="w-full">
                <BrainCircuit className="h-4 w-4" />
                {runningSingle ? "Analyzing Buyer Fit..." : "Run AI Qualification"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Qualification Output</CardTitle>
                <CardDescription>
                  Structured assessment, fit score (0–100), and recommended next action
                </CardDescription>
              </div>
              {singleResult && <ScoreBadge score={singleResult.relevance_score} />}
            </CardHeader>
            <CardContent>
              {!singleResult ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Run a classification on the left to inspect AI buyer scoring and reasoning.
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={singleResult.is_business ? "emerald" : "rose"}>
                      {singleResult.is_business ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {singleResult.is_business ? "Commercial B2B Entity" : "Individual / Non-B2B"}
                    </Badge>
                    <Badge variant={singleResult.is_relevant ? "blue" : "muted"}>
                      {singleResult.is_relevant ? "Product Relevant" : "Low Product Fit"}
                    </Badge>
                    <Badge variant="indigo">{singleResult.buyer_category}</Badge>
                    <Badge variant="muted">{singleResult.provider_mode}</Badge>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Qualification Summary
                    </div>
                    <p className="text-slate-200 leading-5">{singleResult.qualification_summary}</p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Why This Lead Is Relevant
                    </div>
                    <p className="text-slate-300 leading-5">{singleResult.why_relevant}</p>
                  </div>

                  <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 p-3.5 space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                      Recommended Next Action
                    </div>
                    <p className="text-blue-100 leading-5">{singleResult.recommended_next_action}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Bulk Classification */}
        <TabsContent value="bulk">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Bulk Lead Classification</CardTitle>
                <CardDescription>
                  Score multiple prospects against "{exportProduct}"
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                {unclassifiedLeads.length > 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={runningBulk}
                    onClick={() => handleRunBulk(unclassifiedLeads.map((l) => l.id))}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Classify {unclassifiedLeads.length} Unclassified
                  </Button>
                )}
                <Button
                  size="sm"
                  disabled={runningBulk}
                  onClick={() => handleRunBulk()}
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                  {runningBulk ? "Classifying..." : "Classify Selected"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0A0F1A] text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-2.5 w-10">
                        <Checkbox
                          checked={leads.length > 0 && leads.every((l) => bulkSelected[l.id])}
                          onCheckedChange={(c) => {
                            const next: Record<number, boolean> = {};
                            leads.forEach((l) => (next[l.id] = Boolean(c)));
                            setBulkSelected(next);
                          }}
                        />
                      </th>
                      <th className="px-4 py-2.5">Company</th>
                      <th className="px-4 py-2.5">Industry</th>
                      <th className="px-4 py-2.5">Current Classification</th>
                      <th className="px-4 py-2.5">Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {leads.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2.5">
                          <Checkbox
                            checked={Boolean(bulkSelected[l.id])}
                            onCheckedChange={(c) =>
                              setBulkSelected((prev) => ({ ...prev, [l.id]: Boolean(c) }))
                            }
                          />
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-100">
                          {l.company_name}
                          <div className="text-[11px] font-normal text-slate-400">
                            {l.city ? `${l.city}, ${l.state}` : l.country}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">{l.industry || "—"}</td>
                        <td className="px-4 py-2.5">
                          {l.ai_classification ? (
                            <Badge variant="blue">{l.ai_classification}</Badge>
                          ) : (
                            <Badge variant="muted">Unclassified</Badge>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <ScoreBadge score={l.lead_score} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Classification Audit Log</CardTitle>
                <CardDescription>Stored AI & rule-based qualification decisions</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-800/80 p-0">
              {history.map((h) => (
                <div key={h.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-100">{h.company_name}</span>
                      <Badge variant="indigo">{h.buyer_category}</Badge>
                      <Badge variant="muted">{h.provider_mode}</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreBadge score={h.relevance_score} />
                      <span className="text-[11px] text-slate-500">
                        {formatDateTime(h.created_at)}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-300">{h.qualification_summary}</p>
                  <p className="text-[11px] text-slate-400">
                    <strong className="text-slate-300">Next action:</strong> {h.recommended_next_action}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

