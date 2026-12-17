import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BrainCircuit,
  Building2,
  ExternalLink,
  Mail,
  MailCheck,
  MapPin,
  Pencil,
  Phone,
  Send,
  Trash2,
} from "lucide-react";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SelectNative, Textarea } from "@/components/ui/input";
import {
  OutreachStatusBadge,
  ScoreBadge,
  ValidationStatusBadge,
} from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  LEAD_STATUSES,
  type AIClassificationResult,
  type EmailHistoryRecord,
  type Lead,
} from "@/types";

export function LeadDetailDrawer({
  leadId,
  open,
  onOpenChange,
  onLeadUpdated,
  onEditLead,
  onDeleteLead,
}: {
  leadId: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLeadUpdated: (lead: Lead) => void;
  onEditLead: (lead: Lead) => void;
  onDeleteLead: (lead: Lead) => void;
}) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [lead, setLead] = useState<Lead | null>(null);
  const [emailHistory, setEmailHistory] = useState<EmailHistoryRecord[]>([]);
  const [aiHistory, setAiHistory] = useState<AIClassificationResult[]>([]);
  const [notesDraft, setNotesDraft] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const loadDetail = async (id: number, notifyParent = false) => {
    setLoading(true);
    try {
      const data = await api.getLeadDetail(id);
      setLead(data.lead);
      setEmailHistory(data.email_history);
      setAiHistory(data.ai_history);
      setNotesDraft(data.lead.notes ?? "");
      if (notifyParent) {
        onLeadUpdated(data.lead);
      }
    } catch {
      toast({ title: "Failed to load lead details", variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && leadId !== null) {
      loadDetail(leadId);
    }
  }, [open, leadId]);

  const handleStatusChange = async (status: string) => {
    if (!lead) return;
    setBusyAction("status");
    try {
      const updated = await api.updateLead(lead.id, { outreach_status: status as Lead["outreach_status"] });
      setLead(updated);
      onLeadUpdated(updated);
      toast({ title: "Outreach status updated", description: `Moved to ${status}`, variant: "success" });
    } catch {
      toast({ title: "Failed to update status", variant: "error" });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!lead) return;
    setBusyAction("notes");
    try {
      const updated = await api.updateLead(lead.id, { notes: notesDraft });
      setLead(updated);
      onLeadUpdated(updated);
      toast({ title: "Notes saved", variant: "success" });
    } catch {
      toast({ title: "Failed to save notes", variant: "error" });
    } finally {
      setBusyAction(null);
    }
  };

  const handleValidateEmail = async () => {
    if (!lead) return;
    setBusyAction("validate");
    try {
      await api.validateCrmLeads([lead.id]);
      await loadDetail(lead.id, true);
      toast({ title: "Email validation completed", variant: "success" });
    } catch {
      toast({ title: "Email validation failed", variant: "error" });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClassifyAi = async () => {
    if (!lead) return;
    setBusyAction("ai");
    try {
      await api.classifyLead({
        lead_id: lead.id,
        export_product: lead.product_interest || "Hand-Hammered Singing Bowls & Home Decor",
        target_market: lead.country || "United States",
        save_to_lead: true,
      });
      await loadDetail(lead.id, true);
      toast({ title: "AI qualification updated", variant: "success" });
    } catch {
      toast({ title: "AI classification failed", variant: "error" });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="p-6">
        {loading || !lead ? (
          <div className="space-y-4 py-10 text-center text-xs text-slate-400">
            Loading buyer intelligence profile...
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div className="pr-8">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {lead.is_demo && <Badge variant="amber">DEMO DATA</Badge>}
                <OutreachStatusBadge status={lead.outreach_status} />
                <ValidationStatusBadge status={lead.email_validation_status} />
                <ScoreBadge score={lead.lead_score} />
              </div>
              <h2 className="text-lg font-semibold text-slate-100">{lead.company_name}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {lead.contact_name || "No contact name"}{" "}
                {lead.job_title ? `• ${lead.job_title}` : ""}
              </p>

              <div className="flex flex-wrap gap-2 mt-4">
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    navigate(`/outreach?leadId=${lead.id}`);
                  }}
                >
                  <Send className="h-3.5 w-3.5" />
                  Compose Outreach
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleClassifyAi}
                  disabled={busyAction === "ai"}
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                  {busyAction === "ai" ? "Analyzing..." : "AI Classify"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleValidateEmail}
                  disabled={busyAction === "validate"}
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  {busyAction === "validate" ? "Checking..." : "Validate Email"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => onEditLead(lead)}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button size="sm" variant="destructive" onClick={() => onDeleteLead(lead)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {/* Stage Selector & Quick Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#0F1624] p-3.5">
              <div>
                <div className="text-[11px] font-medium text-slate-400 mb-1">Outreach Stage</div>
                <SelectNative
                  value={lead.outreach_status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                  disabled={busyAction === "status"}
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-[11px] font-medium text-slate-400">Buyer Segment</div>
                <div className="text-slate-200 font-medium">
                  {lead.buyer_type || "Unspecified"} • {lead.industry || "General"}
                </div>
                <div className="text-[11px] text-slate-500">
                  Source: {lead.lead_source || "Manual"}
                </div>
              </div>
            </div>

            {/* Contact & Location Details */}
            <div className="rounded-lg border border-slate-800 bg-[#0E1420] p-4 space-y-2.5 text-xs">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Company & Contact Info
              </h3>
              <div className="flex items-center gap-2 text-slate-200">
                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="font-mono">{lead.email || "No email"}</span>
              </div>
              {lead.email_validation_detail && (
                <p className="text-[11px] text-slate-400 pl-5">{lead.email_validation_detail}</p>
              )}
              <div className="flex items-center gap-2 text-slate-200">
                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>{lead.phone || "No phone"}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-200">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  {[lead.city, lead.state, lead.country].filter(Boolean).join(", ")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-200">
                <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                {lead.company_website ? (
                  <a
                    href={lead.company_website}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                  >
                    {lead.company_website}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-slate-500">No website recorded</span>
                )}
              </div>
              {lead.product_interest && (
                <div className="pt-1 text-[11px] text-slate-300">
                  <span className="text-slate-500">Product Fit: </span>
                  {lead.product_interest}
                </div>
              )}
            </div>

            {/* AI Qualification */}
            <div className="rounded-lg border border-slate-800 bg-[#0E1420] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  AI Qualification Intelligence
                </h3>
                {lead.ai_classification && <Badge variant="blue">{lead.ai_classification}</Badge>}
              </div>
              {lead.ai_summary ? (
                <div className="space-y-2 text-slate-300 leading-5">
                  <p>{lead.ai_summary}</p>
                  {lead.ai_why_relevant && (
                    <p className="text-[11px] text-slate-400">
                      <strong className="text-slate-300">Why relevant:</strong> {lead.ai_why_relevant}
                    </p>
                  )}
                  {lead.ai_next_action && (
                    <p className="text-[11px] text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded px-2.5 py-1.5">
                      <strong>Next action:</strong> {lead.ai_next_action}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-slate-400 text-xs">
                  No AI classification recorded yet. Click "AI Classify" above to score this prospect.
                </p>
              )}
            </div>

            {/* Notes */}
            <div className="rounded-lg border border-slate-800 bg-[#0E1420] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Notes
                </h3>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleSaveNotes}
                  disabled={busyAction === "notes"}
                >
                  {busyAction === "notes" ? "Saving..." : "Save Notes"}
                </Button>
              </div>
              <Textarea
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                rows={3}
                placeholder="Add buyer research notes..."
              />
            </div>

            {/* Contact / Email History */}
            <div className="rounded-lg border border-slate-800 bg-[#0E1420] p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Outreach History ({emailHistory.length})
              </h3>
              {emailHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No outreach messages logged yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {emailHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-md border border-slate-800 bg-[#0A0F1A] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-200 truncate">{item.subject}</span>
                        <Badge variant={item.delivery_status === "Sent" ? "emerald" : "blue"}>
                          {item.delivery_status}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-slate-400 flex flex-wrap gap-3">
                        <span>{formatDateTime(item.sent_at)}</span>
                        <span>Reply: {item.reply_status}</span>
                        {item.attachment_filename && <span>PDF: {item.attachment_filename}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {aiHistory.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-500">
                  Last AI run ({aiHistory[0].provider_mode}) on {formatDateTime(aiHistory[0].created_at)}
                </div>
              )}
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

