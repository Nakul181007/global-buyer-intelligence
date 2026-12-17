import { useEffect, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Building2,
  ExternalLink,
  Globe,
  Info,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { LeadDetailDrawer } from "@/components/leads/LeadDetailDrawer";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { OutreachStatusBadge, ScoreBadge } from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  BUYER_TYPES,
  type DiscoverySearchResponse,
  type Lead,
  type SearchHistoryItem,
  type SourceConnectorStatus,
} from "@/types";

export function DiscoveryPage() {
  const { toast } = useToast();
  const [productKeyword, setProductKeyword] = useState("Singing bowls");
  const [targetCountry, setTargetCountry] = useState("United States");
  const [stateRegion, setStateRegion] = useState("");
  const [city, setCity] = useState("");
  const [buyerType, setBuyerType] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [contactRole, setContactRole] = useState("Purchasing Manager");
  const [saveSearch, setSaveSearch] = useState(false);

  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<DiscoverySearchResponse | null>(null);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [connectors, setConnectors] = useState<SourceConnectorStatus[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [drawerLeadId, setDrawerLeadId] = useState<number | null>(null);

  const loadHistory = async (saved = savedOnly) => {
    try {
      const items = await api.getSearchHistory(saved);
      setHistory(items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory(savedOnly);
    api.getConnectors().then(setConnectors).catch(() => {});
    // Run initial default query on mount without polluting search history
    runSearch(false, false);
  }, []);

  const runSearch = async (persistSave = saveSearch, logHistory = true) => {
    if (!productKeyword.trim()) {
      toast({ title: "Enter a product keyword", variant: "warning" });
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchBuyers({
        product_keyword: productKeyword.trim(),
        target_country: targetCountry.trim() || "United States",
        state_region: stateRegion.trim() || undefined,
        city: city.trim() || undefined,
        buyer_type: buyerType || undefined,
        industry: industry.trim() || undefined,
        company_size: companySize || undefined,
        contact_role: contactRole.trim() || undefined,
        save_search: persistSave,
        log_history: logHistory,
      });
      setResult(res);
      setConnectors(res.connectors);
      if (logHistory || persistSave) {
        loadHistory(savedOnly);
      }
    } catch {
      toast({ title: "Discovery query failed", variant: "error" });
    } finally {
      setSearching(false);
    }
  };

  const applyHistoryItem = (item: SearchHistoryItem) => {
    setProductKeyword(item.product_keyword);
    setTargetCountry(item.target_country);
    setStateRegion(item.state_region ?? "");
    setCity(item.city ?? "");
    setBuyerType(item.buyer_type ?? "");
    setIndustry(item.industry ?? "");
    setCompanySize(item.company_size ?? "");
    setContactRole(item.contact_role ?? "");
    toast({ title: "Search parameters loaded", description: item.query_name ?? item.product_keyword });
  };

  const handleToggleSave = async (id: number) => {
    try {
      await api.toggleSaveSearch(id);
      loadHistory(savedOnly);
    } catch {
      toast({ title: "Failed to update saved state", variant: "error" });
    }
  };

  const handleDeleteHistory = async (id: number) => {
    try {
      await api.deleteSearchHistory(id);
      loadHistory(savedOnly);
      toast({ title: "Search removed from history" });
    } catch {
      toast({ title: "Could not delete search", variant: "error" });
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest Integration Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5 text-slate-300">
          <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-100">Transparent Discovery Architecture: </span>
            External platforms (Google, LinkedIn, Google Maps, ImportYeti) launch structured manual research queries in new browser tabs without scraping or fabricating external results. Matches shown below come from your CRM database and clearly labeled DEMO DATA.
          </div>
        </div>
        <Button size="sm" onClick={() => setLogModalOpen(true)} className="shrink-0">
          <Plus className="h-3.5 w-3.5" />
          Log Researched Buyer
        </Button>
      </div>

      {/* Search Form */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>International Buyer Search Builder</CardTitle>
            <CardDescription>
              Configure export product keywords, geography, buyer channel, and decision-maker roles
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setProductKeyword("Singing bowls");
                setTargetCountry("United States");
                setStateRegion("California");
                setCity("");
                setBuyerType("Wellness store");
                setIndustry("Wellness & Sound Healing");
                setContactRole("Purchasing Manager");
              }}
            >
              Load Singing Bowl Preset
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(saveSearch);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label>Product Keyword *</Label>
                <Input
                  value={productKeyword}
                  onChange={(e) => setProductKeyword(e.target.value)}
                  placeholder="e.g. Singing bowls, brass home decor"
                />
              </div>
              <div>
                <Label>Target Country</Label>
                <Input
                  value={targetCountry}
                  onChange={(e) => setTargetCountry(e.target.value)}
                  placeholder="United States"
                />
              </div>
              <div>
                <Label>State / Region</Label>
                <Input
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  placeholder="California, Texas, New York..."
                />
              </div>
              <div>
                <Label>City</Label>
                <Input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Austin, Los Angeles, Seattle..."
                />
              </div>
              <div>
                <Label>Buyer Type</Label>
                <SelectNative value={buyerType} onChange={(e) => setBuyerType(e.target.value)}>
                  <option value="">All Buyer Types</option>
                  {BUYER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </SelectNative>
              </div>
              <div>
                <Label>Industry</Label>
                <Input
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="Wellness, Home Decor, Gift..."
                />
              </div>
              <div>
                <Label>Company Size</Label>
                <SelectNative value={companySize} onChange={(e) => setCompanySize(e.target.value)}>
                  <option value="">Any Size</option>
                  <option value="1-10">1–10 employees (Boutique)</option>
                  <option value="10-50">10–50 employees (Regional)</option>
                  <option value="50-200">50–200 employees (Mid-Market)</option>
                  <option value="200+">200+ employees (Enterprise)</option>
                </SelectNative>
              </div>
              <div>
                <Label>Target Contact Role</Label>
                <Input
                  value={contactRole}
                  onChange={(e) => setContactRole(e.target.value)}
                  placeholder="Purchasing Manager, Buyer, Owner"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveSearch}
                  onChange={(e) => setSaveSearch(e.target.checked)}
                />
                Bookmark this search in Saved Searches
              </label>
              <Button type="submit" disabled={searching}>
                <Search className="h-3.5 w-3.5" />
                {searching ? "Generating Research Links & Matching..." : "Run Buyer Discovery"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Main Results + Sidebar History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Manual Research Launchpad */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Manual Research Launchpad</CardTitle>
                <CardDescription>
                  One-click targeted Boolean queries across Google, LinkedIn, Google Maps, and Trade Directories
                </CardDescription>
              </div>
              <Badge variant="emerald">Active</Badge>
            </CardHeader>
            <CardContent>
              {!result ? (
                <p className="text-xs text-slate-400">Run a search above to generate research links.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {result.research_links.map((link) => (
                    <a
                      key={link.platform}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group rounded-lg border border-slate-800 bg-[#0A0F1A] hover:border-blue-500/40 hover:bg-[#0F172A] p-3.5 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-blue-300 group-hover:text-blue-200">
                            {link.platform}
                          </span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-blue-300" />
                        </div>
                        <div className="text-xs font-medium text-slate-100 mt-1">{link.title}</div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-4">{link.description}</p>
                      </div>
                      <div className="rounded bg-[#070B12] border border-slate-800/80 px-2 py-1 text-[10px] font-mono text-slate-400 truncate">
                        {link.query_used}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Directory Matches */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  CRM & Demo Buyer Directory Matches ({result?.directory_matches.length ?? 0})
                </CardTitle>
                <CardDescription>
                  Ranked by keyword, geography, buyer channel, and role relevance
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {!result || result.directory_matches.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No matching records in local directory"
                  description="Use the Manual Research Launchpad links above to find buyers on Google, LinkedIn, or Maps, then click 'Log Researched Buyer' to save them."
                  action={
                    <Button size="sm" onClick={() => setLogModalOpen(true)}>
                      <Plus className="h-3.5 w-3.5" />
                      Log Researched Buyer
                    </Button>
                  }
                />
              ) : (
                result.directory_matches.map(({ lead, match_score, match_reasons }) => (
                  <div
                    key={lead.id}
                    className="rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {lead.company_name}
                        </span>
                        {lead.is_demo && <Badge variant="amber">DEMO DATA</Badge>}
                        <Badge variant="blue">{lead.buyer_type || "Buyer"}</Badge>
                        <OutreachStatusBadge status={lead.outreach_status} />
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {lead.contact_name || "No contact"} {lead.job_title ? `(${lead.job_title})` : ""}{" "}
                        • {[lead.city, lead.state, lead.country].filter(Boolean).join(", ")}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="font-mono">{lead.email || "No email"}</span>
                        {lead.company_website && (
                          <a
                            href={lead.company_website}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                          >
                            <Globe className="h-3 w-3" /> Website
                          </a>
                        )}
                        <span>Source: {lead.lead_source || "Manual"}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 pt-1">
                        {match_reasons.map((r) => (
                          <span
                            key={r}
                            className="text-[10px] rounded bg-slate-800/80 text-slate-300 px-1.5 py-0.5"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] text-slate-500">Query Fit</div>
                        <ScoreBadge score={match_score} />
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => setDrawerLeadId(lead.id)}>
                        Inspect Lead
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: Saved Searches, History & Source Integration Architecture */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Search History & Saved</CardTitle>
                <CardDescription>Click any query to reload filters</CardDescription>
              </div>
              <Button
                size="sm"
                variant={savedOnly ? "default" : "outline"}
                onClick={() => {
                  const next = !savedOnly;
                  setSavedOnly(next);
                  loadHistory(next);
                }}
              >
                {savedOnly ? "Saved Only" : "All History"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-2 max-h-96 overflow-y-auto">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No search history yet.</p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-slate-800 bg-[#0A0F1A] p-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => applyHistoryItem(item)}
                        className="text-left font-medium text-slate-200 hover:text-blue-300 transition-colors"
                      >
                        {item.query_name || item.product_keyword}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleToggleSave(item.id)}
                          className="p-1 text-slate-400 hover:text-amber-400"
                          title={item.is_saved ? "Remove bookmark" : "Save search"}
                        >
                          {item.is_saved ? (
                            <BookmarkCheck className="h-3.5 w-3.5 text-amber-400" />
                          ) : (
                            <Bookmark className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteHistory(item.id)}
                          className="p-1 text-slate-500 hover:text-rose-400"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 flex flex-wrap gap-2">
                      <span>{item.target_country}</span>
                      {item.buyer_type && <span>• {item.buyer_type}</span>}
                      <span>• {item.results_count} matches</span>
                    </div>
                    <div className="text-[10px] text-slate-500">{formatDateTime(item.created_at)}</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Source Integration Architecture</CardTitle>
                <CardDescription>Pluggable connectors & API readiness</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {connectors.map((c) => (
                <div
                  key={c.id}
                  className="rounded-md border border-slate-800 bg-[#0A0F1A] p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-200">{c.name}</span>
                    <Badge variant={c.status === "active" ? "emerald" : "muted"}>
                      {c.status === "active" ? "Active" : "Not Configured"}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-4">{c.description}</p>
                  {c.required_env_var && c.status !== "active" && (
                    <div className="text-[10px] font-mono text-slate-500 pt-0.5">
                      Env var: {c.required_env_var}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <LeadFormDialog
        open={logModalOpen}
        onOpenChange={(o) => {
          setLogModalOpen(o);
          if (!o) setEditingLead(null);
        }}
        lead={editingLead}
        prefill={
          editingLead
            ? undefined
            : {
                country: targetCountry || "United States",
                state: stateRegion,
                city,
                buyer_type: buyerType || "Importer",
                industry: industry || "Wellness & Home Decor",
                product_interest: productKeyword,
                lead_source: "Manual Research (Google/LinkedIn/Maps)",
                outreach_status: "Researched",
              }
        }
        onSuccess={() => runSearch(false, false)}
      />

      <LeadDetailDrawer
        leadId={drawerLeadId}
        open={drawerLeadId !== null}
        onOpenChange={(o) => !o && setDrawerLeadId(null)}
        onLeadUpdated={() => runSearch(false, false)}
        onEditLead={(lead) => {
          setDrawerLeadId(null);
          setEditingLead(lead);
          setLogModalOpen(true);
        }}
        onDeleteLead={(lead) => setDeleteTarget(lead)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Buyer Lead"
        description={`Are you sure you want to permanently remove ${deleteTarget?.company_name}?`}
        confirmLabel="Delete Lead"
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await api.deleteLead(deleteTarget.id);
            toast({ title: "Lead deleted", description: deleteTarget.company_name });
            setDeleteTarget(null);
            setDrawerLeadId(null);
            runSearch(false, false);
          } catch {
            toast({ title: "Failed to delete lead", variant: "error" });
          }
        }}
      />
    </div>
  );
}

