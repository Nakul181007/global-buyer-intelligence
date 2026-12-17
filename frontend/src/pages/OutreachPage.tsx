import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Info,
  Mail,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ValidationStatusBadge } from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type {
  CampaignRecord,
  EmailHistoryRecord,
  EmailTemplate,
  Lead,
  OutreachPreviewRecipient,
  UploadedAttachment,
  UserSettingsData,
} from "@/types";

const VARIABLES = [
  "{{contact_name}}",
  "{{company_name}}",
  "{{product_name}}",
  "{{country}}",
  "{{sender_name}}",
];

export function OutreachPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const initialTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<string>(
    initialTab && ["compose", "history", "templates", "campaigns"].includes(initialTab)
      ? initialTab
      : "compose"
  );

  const [leads, setLeads] = useState<Lead[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [history, setHistory] = useState<EmailHistoryRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [settings, setSettings] = useState<UserSettingsData | null>(null);

  // Composer state
  const [campaignName, setCampaignName] = useState("US Wellness & Decor Export Outreach");
  const [productName, setProductName] = useState("Hand-Hammered Singing Bowls");
  const [senderName, setSenderName] = useState("Aarav Mehta");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string>("");
  const [selectedLeadIds, setSelectedLeadIds] = useState<Record<number, boolean>>({});
  const [recipientSearch, setRecipientSearch] = useState("");
  const [allowAlreadyContacted, setAllowAlreadyContacted] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);

  // Preview / Confirmation dialog
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [previewData, setPreviewData] = useState<{
    mode: string;
    gmail_ready: boolean;
    sender_name: string;
    sender_email: string;
    attachment?: UploadedAttachment | null;
    eligible_count: number;
    skipped_count: number;
    recipients: OutreachPreviewRecipient[];
  } | null>(null);

  // Template creator modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [newTplName, setNewTplName] = useState("");
  const [newTplCategory, setNewTplCategory] = useState("Export Outreach");
  const [newTplSubject, setNewTplSubject] = useState("");
  const [newTplBody, setNewTplBody] = useState("");

  // Gmail Setup guide modal
  const [gmailGuideOpen, setGmailGuideOpen] = useState(false);

  const loadAll = async () => {
    try {
      const [leadsRes, tpls, atts, hist, camps, sett] = await Promise.all([
        api.listLeads({ page: 1, page_size: 100 }),
        api.getTemplates(),
        api.getAttachments(),
        api.getEmailHistory(),
        api.getCampaigns(),
        api.getSettings(),
      ]);
      setLeads(leadsRes.items);
      setTemplates(tpls);
      setAttachments(atts);
      setHistory(hist);
      setCampaigns(camps);
      setSettings(sett);
      setSenderName(sett.sender_name);

      if (tpls.length > 0 && !subject) {
        const def = tpls.find((t) => t.is_default) || tpls[0];
        setSubject(def.subject);
        setBody(def.body);
      }

      // Preselect from URL if navigated from Lead CRM
      const singleId = searchParams.get("leadId");
      const multiIds = searchParams.get("leadIds");
      if (singleId) {
        setSelectedLeadIds({ [Number(singleId)]: true });
      } else if (multiIds) {
        const map: Record<number, boolean> = {};
        multiIds.split(",").forEach((id) => {
          if (Number(id)) map[Number(id)] = true;
        });
        setSelectedLeadIds(map);
      }
    } catch {
      toast({ title: "Failed to load outreach workspace", variant: "error" });
    }
  };

  useEffect(() => {
    loadAll();
    if (searchParams.get("gmail") === "connected") {
      toast({ title: "Gmail OAuth2 Connected", variant: "success" });
    }
  }, []);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam && ["compose", "history", "templates", "campaigns"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const selectedIdsList = useMemo(
    () =>
      Object.entries(selectedLeadIds)
        .filter(([, checked]) => checked)
        .map(([id]) => Number(id)),
    [selectedLeadIds]
  );

  const filteredRecipients = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (l) =>
        l.company_name.toLowerCase().includes(q) ||
        (l.contact_name || "").toLowerCase().includes(q) ||
        (l.email || "").toLowerCase().includes(q) ||
        (l.city || "").toLowerCase().includes(q)
    );
  }, [leads, recipientSearch]);

  const sampleLead = useMemo(
    () => leads.find((l) => selectedLeadIds[l.id]) || leads[0] || null,
    [leads, selectedLeadIds]
  );

  const renderSampleText = (tpl: string) => {
    if (!sampleLead) return tpl;
    return tpl
      .split("{{company_name}}").join(sampleLead.company_name || "your team")
      .split("{{contact_name}}").join(sampleLead.contact_name || "Purchasing Team")
      .split("{{product_name}}").join(productName || "Hand-Hammered Singing Bowls")
      .split("{{country}}").join(sampleLead.country || "United States")
      .split("{{sender_name}}").join(senderName || "Export Sales Team");
  };

  const applyTemplate = (tplId: string) => {
    const found = templates.find((t) => String(t.id) === tplId);
    if (found) {
      setSubject(found.subject);
      setBody(found.body);
      toast({ title: "Template loaded", description: found.name });
    }
  };

  const handleUploadPdf = async (file: File | undefined) => {
    if (!file) return;
    try {
      const uploaded = await api.uploadAttachment(file);
      setAttachments((prev) => [uploaded, ...prev]);
      setSelectedAttachmentId(String(uploaded.id));
      toast({
        title: "Presentation PDF uploaded",
        description: `${uploaded.original_filename} (${formatBytes(uploaded.size_bytes)})`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "PDF upload failed",
        description: err instanceof Error ? err.message : "Invalid PDF",
        variant: "error",
      });
    }
  };

  const handlePreview = async () => {
    if (selectedIdsList.length === 0) {
      toast({ title: "Select at least one recipient lead", variant: "warning" });
      return;
    }
    if (!subject.trim() || !body.trim()) {
      toast({ title: "Subject and email body are required", variant: "warning" });
      return;
    }
    setPreviewLoading(true);
    try {
      const res = await api.previewOutreach({
        lead_ids: selectedIdsList,
        subject,
        body,
        product_name: productName,
        sender_name: senderName,
        attachment_id: selectedAttachmentId ? Number(selectedAttachmentId) : null,
        allow_already_contacted: allowAlreadyContacted,
      });
      setPreviewData(res);
      setPreviewOpen(true);
    } catch {
      toast({ title: "Could not generate outreach preview", variant: "error" });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!previewData || previewData.eligible_count === 0) return;
    setSending(true);
    try {
      const res = await api.sendOutreach({
        lead_ids: selectedIdsList,
        subject,
        body,
        product_name: productName,
        sender_name: senderName,
        attachment_id: selectedAttachmentId ? Number(selectedAttachmentId) : null,
        allow_already_contacted: allowAlreadyContacted,
        campaign_name: campaignName,
        confirmed_by_user: true,
      });
      setPreviewOpen(false);
      setSelectedLeadIds({});
      toast({
        title:
          res.mode === "gmail_oauth"
            ? `Sent ${res.sent_count} email(s) via Gmail`
            : `Logged ${res.sent_count} Demo Outreach Email(s)`,
        description:
          res.mode === "demo_simulation"
            ? "Gmail OAuth is not configured — logged transparently in Demo Simulation Mode."
            : undefined,
        variant: "success",
      });
      loadAll();
    } catch (err: unknown) {
      toast({
        title: "Outreach send failed",
        description: err instanceof Error ? err.message : "Error sending",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const handleUpdateReply = async (
    historyId: number,
    replyStatus: EmailHistoryRecord["reply_status"]
  ) => {
    try {
      await api.updateReplyStatus(historyId, replyStatus);
      toast({ title: "Reply status updated", description: replyStatus, variant: "success" });
      loadAll();
    } catch {
      toast({ title: "Failed to update reply status", variant: "error" });
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTplName.trim() || !newTplSubject.trim() || !newTplBody.trim()) {
      toast({ title: "Fill in template name, subject, and body", variant: "warning" });
      return;
    }
    try {
      const created = await api.createTemplate({
        name: newTplName,
        category: newTplCategory,
        subject: newTplSubject,
        body: newTplBody,
      });
      setTemplates((prev) => [...prev, created]);
      setTplModalOpen(false);
      setNewTplName("");
      setNewTplSubject("");
      setNewTplBody("");
      toast({ title: "Template saved", variant: "success" });
    } catch {
      toast({ title: "Could not save template", variant: "error" });
    }
  };

  const handleConnectGmail = async () => {
    try {
      const { auth_url } = await api.getGmailAuthUrl();
      window.location.href = auth_url;
    } catch {
      setGmailGuideOpen(true);
    }
  };

  return (
    <div className="space-y-5">
      {/* Gmail Integration Status Bar */}
      <div
        className={`rounded-lg border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          settings?.gmail_connected
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
            : "border-slate-700 bg-[#0E1420] text-slate-200"
        }`}
      >
        <div className="flex items-start gap-2.5">
          <Mail className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">
              {settings?.gmail_connected
                ? `Gmail OAuth2 Connected (${settings.gmail_connected_email})`
                : "Email Outreach Running in Transparent Demo Mode"}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {settings?.gmail_connected
                ? "Confirmed campaigns dispatch through your authorized Gmail account with PDF attachments."
                : "Gmail OAuth credentials are not configured yet. Confirming send logs messages in Demo Simulation Mode without claiming live email delivery."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {settings?.gmail_connected ? (
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await api.disconnectGmail();
                loadAll();
              }}
            >
              Disconnect Gmail
            </Button>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={() => setGmailGuideOpen(true)}>
                <Info className="h-3.5 w-3.5" />
                Gmail Setup Guide
              </Button>
              <Button size="sm" onClick={handleConnectGmail}>
                Connect Gmail OAuth
              </Button>
            </>
          )}
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          setActiveTab(val);
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            next.set("tab", val);
            return next;
          });
        }}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="compose">Campaign Composer</TabsTrigger>
          <TabsTrigger value="history">Email History ({history.length})</TabsTrigger>
          <TabsTrigger value="templates">Template Library ({templates.length})</TabsTrigger>
          <TabsTrigger value="campaigns">Campaigns ({campaigns.length})</TabsTrigger>
        </TabsList>

        {/* Compose */}
        <TabsContent value="compose" className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left: Recipient Selector */}
          <Card className="xl:col-span-1">
            <CardHeader>
              <div>
                <CardTitle>1. Select Recipients ({selectedIdsList.length})</CardTitle>
                <CardDescription>
                  Invalid emails & prior contacts are flagged automatically
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                <Input
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  placeholder="Filter recipients..."
                  className="pl-8"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const next: Record<number, boolean> = {};
                    leads.forEach((l) => {
                      if (
                        l.email &&
                        l.email_validation_status === "Valid" &&
                        !l.last_contacted &&
                        l.outreach_status !== "Not Interested"
                      ) {
                        next[l.id] = true;
                      }
                    });
                    setSelectedLeadIds(next);
                  }}
                >
                  Select Valid Uncontacted
                </Button>
                {selectedIdsList.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedLeadIds({})}
                  >
                    Clear ({selectedIdsList.length})
                  </Button>
                )}
              </div>

              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowAlreadyContacted}
                  onChange={(e) => setAllowAlreadyContacted(e.target.checked)}
                />
                Allow re-sending to previously contacted leads
              </label>

              <div className="max-h-[410px] overflow-y-auto divide-y divide-slate-800/70 border border-slate-800 rounded-md">
                {filteredRecipients.map((lead) => {
                  const isInvalid = lead.email_validation_status === "Invalid" || !lead.email;
                  const contacted = Boolean(lead.last_contacted);
                  return (
                    <label
                      key={lead.id}
                      className="flex items-start gap-2.5 p-2.5 hover:bg-slate-800/30 cursor-pointer text-xs"
                    >
                      <Checkbox
                        checked={Boolean(selectedLeadIds[lead.id])}
                        onCheckedChange={(c) =>
                          setSelectedLeadIds((prev) => ({ ...prev, [lead.id]: Boolean(c) }))
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium text-slate-100 truncate">
                            {lead.company_name}
                          </span>
                          <ValidationStatusBadge status={lead.email_validation_status} />
                        </div>
                        <div className="text-[11px] text-slate-400 truncate font-mono">
                          {lead.email || "No email"}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                          <span className="text-slate-500">{lead.contact_name || "Buyer"}</span>
                          {contacted && <Badge variant="indigo">Already Contacted</Badge>}
                          {isInvalid && <Badge variant="rose">Blocked</Badge>}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Right: Email Composer + PDF Attachment */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>2. Personalize Email & Attach Presentation PDF</CardTitle>
                <CardDescription>
                  No emails are ever sent without an explicit preview and confirmation step
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Campaign Name</Label>
                  <Input
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Product Name ({"{{product_name}}"})</Label>
                  <Input
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Sender Name ({"{{sender_name}}"})</Label>
                  <Input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Load Template</Label>
                  <SelectNative onChange={(e) => applyTemplate(e.target.value)} defaultValue="">
                    <option value="" disabled>
                      Choose a saved template...
                    </option>
                    {templates.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.name}
                      </option>
                    ))}
                  </SelectNative>
                </div>
                <div>
                  <Label>Product Presentation PDF Attachment</Label>
                  <div className="flex items-center gap-2">
                    <SelectNative
                      value={selectedAttachmentId}
                      onChange={(e) => setSelectedAttachmentId(e.target.value)}
                    >
                      <option value="">No PDF attachment</option>
                      {attachments.map((a) => (
                        <option key={a.id} value={String(a.id)}>
                          {a.original_filename} ({formatBytes(a.size_bytes)})
                        </option>
                      ))}
                    </SelectNative>
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-700 bg-[#162033] px-3 text-xs font-medium text-slate-200 hover:bg-[#1D2940] shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      Upload PDF
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        className="hidden"
                        onChange={(e) => handleUploadPdf(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {selectedAttachmentId && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-blue-500/25 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      Attached:{" "}
                      {
                        attachments.find((a) => String(a.id) === selectedAttachmentId)
                          ?.original_filename
                      }
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <a
                      href={api.getAttachmentViewUrl(Number(selectedAttachmentId))}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Preview PDF
                    </a>
                    <button
                      type="button"
                      onClick={() => setSelectedAttachmentId("")}
                      className="text-[11px] text-slate-300 hover:text-white hover:underline"
                    >
                      Detach
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const idNum = Number(selectedAttachmentId);
                        await api.deleteAttachment(idNum);
                        setAttachments((prev) => prev.filter((a) => a.id !== idNum));
                        setSelectedAttachmentId("");
                        toast({ title: "PDF attachment deleted" });
                      }}
                      className="text-[11px] text-rose-300 hover:text-rose-200"
                      title="Delete uploaded PDF"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div>
                <Label>Subject Line *</Label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Handcrafted Indian {{product_name}} for {{company_name}}"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <Label className="mb-0">Email Body *</Label>
                  <div className="flex flex-wrap gap-1">
                    {VARIABLES.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setBody((prev) => `${prev}${prev.endsWith(" ") || prev === "" ? "" : " "}${v}`)}
                        className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono text-blue-300 hover:bg-slate-700"
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={10}
                  className="font-sans leading-5"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowLivePreview((p) => !p)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {showLivePreview ? "Hide Sample Preview" : "Sample Preview"}
                  </Button>
                  <span className="text-xs text-slate-400">
                    {selectedIdsList.length} lead(s) selected
                  </span>
                </div>
                <Button onClick={handlePreview} disabled={previewLoading}>
                  <ShieldCheck className="h-4 w-4" />
                  {previewLoading ? "Validating Recipients..." : "Preview & Confirm Outreach"}
                </Button>
              </div>

              {showLivePreview && sampleLead && (
                <div className="rounded-lg border border-slate-800 bg-[#0A0F1A] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Live Token Preview for <strong className="text-slate-200">{sampleLead.company_name}</strong>
                    </span>
                    <Badge variant="muted">Live Preview</Badge>
                  </div>
                  <div className="font-medium text-slate-100">
                    Subject: {renderSampleText(subject)}
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-300 border-t border-slate-800 pt-2">
                    {renderSampleText(body)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Email History */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Outreach & Reply Tracking Log</CardTitle>
                <CardDescription>
                  Update reply statuses to keep CRM stages and dashboard conversion metrics accurate
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0A0F1A] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Company / Recipient</th>
                    <th className="px-4 py-2.5">Subject & Attachment</th>
                    <th className="px-4 py-2.5">Delivery Mode</th>
                    <th className="px-4 py-2.5">Reply Status</th>
                    <th className="px-4 py-2.5">Sent At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {history.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/25">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-100">{item.company_name}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {item.recipient_email}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 max-w-xs">
                        <div className="text-slate-200 truncate">{item.subject}</div>
                        {item.attachment_filename && (
                          <div className="text-[10px] text-blue-300 flex items-center gap-1 mt-0.5">
                            <FileText className="h-3 w-3" />
                            {item.attachment_filename}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={item.delivery_status === "Sent" ? "emerald" : item.delivery_status === "Failed" ? "rose" : "blue"}>
                            {item.delivery_status}
                          </Badge>
                          {item.mode !== "gmail_oauth" && (
                            <Badge variant="amber">SIMULATED</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <SelectNative
                          value={item.reply_status}
                          onChange={(e) =>
                            handleUpdateReply(
                              item.id,
                              e.target.value as EmailHistoryRecord["reply_status"]
                            )
                          }
                          className="w-36 h-7 text-[11px]"
                        >
                          <option value="None">No Reply Yet</option>
                          <option value="Replied">Replied</option>
                          <option value="Interested">Interested</option>
                          <option value="Not Interested">Not Interested</option>
                        </SelectNative>
                      </td>
                      <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTime(item.sent_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Template Library */}
        <TabsContent value="templates" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setTplModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Email Template
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <Card key={tpl.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{tpl.name}</CardTitle>
                    <CardDescription>{tpl.category}</CardDescription>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {tpl.is_default && <Badge variant="blue">Default</Badge>}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => applyTemplate(String(tpl.id))}
                    >
                      Use
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await api.deleteTemplate(tpl.id);
                        loadAll();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="text-xs space-y-2">
                  <div className="font-medium text-slate-200">Subject: {tpl.subject}</div>
                  <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-400 bg-[#0A0F1A] border border-slate-800 rounded p-3 max-h-40 overflow-y-auto">
                    {tpl.body}
                  </pre>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Campaigns */}
        <TabsContent value="campaigns">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0A0F1A] text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Campaign</th>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Sent / Total</th>
                    <th className="px-4 py-2.5">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-medium text-slate-100">{c.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">{c.product_name}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={c.status === "Completed" ? "emerald" : "blue"}>
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {c.sent_count} / {c.total_recipients}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">
                        {formatDateTime(c.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Preview & Mandatory User Confirmation Modal */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Confirm Outreach Dispatch</DialogTitle>
            <DialogDescription>
              Review recipient validation, duplicate outreach checks, and personalized message previews before confirming.
            </DialogDescription>
          </DialogHeader>

          {previewData && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0A0F1A] p-3">
                <div>
                  <span className="text-slate-400">Dispatch Mode: </span>
                  <Badge variant={previewData.gmail_ready ? "emerald" : "amber"}>
                    {previewData.gmail_ready
                      ? "Live Gmail OAuth2 Send"
                      : "Demo Simulation Mode (No Real Email Sent)"}
                  </Badge>
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-emerald-400">
                    Eligible: {previewData.eligible_count}
                  </span>
                  <span className="text-amber-400">
                    Skipped: {previewData.skipped_count}
                  </span>
                </div>
              </div>

              {previewData.attachment && (
                <div className="flex items-center gap-2 text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded px-3 py-2">
                  <Paperclip className="h-3.5 w-3.5" />
                  PDF Attachment: {previewData.attachment.original_filename} (
                  {formatBytes(previewData.attachment.size_bytes)})
                </div>
              )}

              <div className="max-h-80 overflow-y-auto space-y-2.5">
                {previewData.recipients.map((r) => (
                  <div
                    key={r.lead_id}
                    className={`rounded-lg border p-3 space-y-1.5 ${
                      r.can_send
                        ? "border-slate-800 bg-[#0A0F1A]"
                        : "border-rose-500/25 bg-rose-500/5 opacity-75"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium text-slate-100">
                        {r.company_name} — <span className="font-mono text-slate-300">{r.email || "no email"}</span>
                      </div>
                      {r.can_send ? (
                        <Badge variant="emerald">
                          <CheckCircle2 className="h-3 w-3" /> Ready
                        </Badge>
                      ) : (
                        <Badge variant="rose">
                          <AlertTriangle className="h-3 w-3" /> Skipped: {r.skip_reason}
                        </Badge>
                      )}
                    </div>
                    {r.can_send && (
                      <>
                        <div className="text-slate-200 font-medium">
                          Subject: {r.rendered_subject}
                        </div>
                        <pre className="whitespace-pre-wrap font-sans text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
                          {r.rendered_body}
                        </pre>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {sending && (
                <div className="space-y-1.5 rounded-md border border-blue-500/30 bg-blue-500/10 p-3">
                  <div className="flex items-center justify-between text-[11px] text-blue-200">
                    <span>
                      {previewData.gmail_ready
                        ? "Dispatching messages via Gmail OAuth2..."
                        : "Logging verified outreach in Demo Simulation Mode..."}
                    </span>
                    <span className="font-mono">Processing {previewData.eligible_count}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full w-2/3 animate-pulse rounded-full bg-blue-500" />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <Button variant="outline" onClick={() => setPreviewOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleConfirmSend}
                  disabled={sending || previewData.eligible_count === 0}
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending
                    ? "Dispatching..."
                    : previewData.gmail_ready
                      ? `Confirm & Send ${previewData.eligible_count} Email(s)`
                      : `Confirm & Log ${previewData.eligible_count} Demo Email(s)`}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* New Template Dialog */}
      <Dialog open={tplModalOpen} onOpenChange={setTplModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Outreach Template</DialogTitle>
            <DialogDescription>
              Use variables like {"{{company_name}}"}, {"{{contact_name}}"}, {"{{product_name}}"}, {"{{country}}"}, {"{{sender_name}}"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Template Name</Label>
              <Input value={newTplName} onChange={(e) => setNewTplName(e.target.value)} />
            </div>
            <div>
              <Label>Category</Label>
              <Input value={newTplCategory} onChange={(e) => setNewTplCategory(e.target.value)} />
            </div>
            <div>
              <Label>Subject</Label>
              <Input value={newTplSubject} onChange={(e) => setNewTplSubject(e.target.value)} />
            </div>
            <div>
              <Label>Body</Label>
              <Textarea value={newTplBody} onChange={(e) => setNewTplBody(e.target.value)} rows={6} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setTplModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateTemplate}>Save Template</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Gmail Setup Guide Dialog */}
      <Dialog open={gmailGuideOpen} onOpenChange={setGmailGuideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gmail API OAuth2 Setup Guide</DialogTitle>
            <DialogDescription>
              Follow these steps to enable live email sending from your Gmail account.
            </DialogDescription>
          </DialogHeader>
          <ol className="list-decimal list-inside space-y-2 text-xs text-slate-300 leading-5">
            <li>Open the Google Cloud Console and create or select a project.</li>
            <li>Enable the <strong>Gmail API</strong> under APIs & Services.</li>
            <li>Configure the OAuth consent screen and add scope <code className="text-blue-300">https://www.googleapis.com/auth/gmail.send</code>.</li>
            <li>Create an <strong>OAuth 2.0 Client ID (Web Application)</strong> with redirect URI <code className="text-blue-300">http://localhost:8000/api/settings/gmail/callback</code>.</li>
            <li>Set <code className="text-blue-300">GMAIL_CLIENT_ID</code> and <code className="text-blue-300">GMAIL_CLIENT_SECRET</code> in <code className="text-blue-300">.env</code> and restart the FastAPI backend.</li>
            <li>Click <strong>Connect Gmail OAuth</strong> above to authorize sending.</li>
          </ol>
        </DialogContent>
      </Dialog>
    </div>
  );
}

