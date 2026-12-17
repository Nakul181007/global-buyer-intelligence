import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { BUYER_TYPES, LEAD_STATUSES, type DuplicateMatch, type Lead } from "@/types";

const leadSchema = z.object({
  company_name: z.string().min(1, "Company name is required"),
  contact_name: z.string().optional(),
  job_title: z.string().optional(),
  company_website: z.string().optional(),
  email: z
    .string()
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email format"),
  phone: z.string().optional(),
  country: z.string().min(1, "Country is required"),
  state: z.string().optional(),
  city: z.string().optional(),
  industry: z.string().optional(),
  buyer_type: z.string().optional(),
  product_interest: z.string().optional(),
  lead_source: z.string().optional(),
  outreach_status: z.string().default("New"),
  lead_score: z.coerce.number().min(0).max(100).default(60),
  notes: z.string().optional(),
});

type LeadFormValues = z.infer<typeof leadSchema>;

export function LeadFormDialog({
  open,
  onOpenChange,
  lead,
  prefill,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead?: Lead | null;
  prefill?: Partial<LeadFormValues>;
  onSuccess: (saved: Lead) => void;
}) {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [dupMatches, setDupMatches] = useState<DuplicateMatch[]>([]);
  const [allowCompanyDup, setAllowCompanyDup] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      country: "United States",
      outreach_status: "New",
      lead_score: 60,
      lead_source: "Manual Research",
    },
  });

  useEffect(() => {
    if (open) {
      setDupMatches([]);
      setAllowCompanyDup(false);
      if (lead) {
        reset({
          company_name: lead.company_name,
          contact_name: lead.contact_name ?? "",
          job_title: lead.job_title ?? "",
          company_website: lead.company_website ?? "",
          email: lead.email ?? "",
          phone: lead.phone ?? "",
          country: lead.country,
          state: lead.state ?? "",
          city: lead.city ?? "",
          industry: lead.industry ?? "",
          buyer_type: lead.buyer_type ?? "",
          product_interest: lead.product_interest ?? "",
          lead_source: lead.lead_source ?? "Manual Research",
          outreach_status: lead.outreach_status,
          lead_score: lead.lead_score,
          notes: lead.notes ?? "",
        });
      } else {
        reset({
          company_name: prefill?.company_name ?? "",
          contact_name: prefill?.contact_name ?? "",
          job_title: prefill?.job_title ?? "",
          company_website: prefill?.company_website ?? "",
          email: prefill?.email ?? "",
          phone: prefill?.phone ?? "",
          country: prefill?.country ?? "United States",
          state: prefill?.state ?? "",
          city: prefill?.city ?? "",
          industry: prefill?.industry ?? "",
          buyer_type: prefill?.buyer_type ?? "Importer",
          product_interest: prefill?.product_interest ?? "Singing Bowls & Home Decor",
          lead_source: prefill?.lead_source ?? "Manual Research",
          outreach_status: prefill?.outreach_status ?? "New",
          lead_score: prefill?.lead_score ?? 65,
          notes: prefill?.notes ?? "",
        });
      }
    }
  }, [open, lead, prefill, reset]);

  const emailVal = watch("email");
  const companyVal = watch("company_name");
  const websiteVal = watch("company_website");

  useEffect(() => {
    if (!open || (!emailVal && !companyVal)) return;
    const timer = setTimeout(() => {
      api
        .checkDuplicate({
          email: emailVal || undefined,
          company_name: companyVal || undefined,
          company_website: websiteVal || undefined,
          exclude_lead_id: lead?.id,
        })
        .then((res) => setDupMatches(res.matches))
        .catch(() => {});
    }, 450);
    return () => clearTimeout(timer);
  }, [open, emailVal, companyVal, websiteVal, lead?.id]);

  const onSubmit = async (values: LeadFormValues) => {
    setSubmitting(true);
    try {
      const saved = lead
        ? await api.updateLead(lead.id, values as Partial<Lead>)
        : await api.createLead({
            ...(values as Partial<Lead>),
            allow_duplicate_company: allowCompanyDup,
          });
      toast({
        title: lead ? "Lead updated" : "Lead added to CRM",
        description: `${saved.company_name} saved successfully.`,
        variant: "success",
      });
      onSuccess(saved);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        toast({
          title: err.status === 409 ? "Duplicate Lead Detected" : "Could not save lead",
          description: err.message,
          variant: "error",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{lead ? "Edit Buyer Lead" : "Add New Buyer Lead"}</DialogTitle>
          <DialogDescription>
            {lead
              ? "Update buyer contact details, qualification score, or outreach stage."
              : "Log a researched international buyer into the CRM. Emails and domains are automatically checked for duplicates."}
          </DialogDescription>
        </DialogHeader>

        {dupMatches.length > 0 && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              Potential Duplicate Detected ({dupMatches.length})
            </div>
            <ul className="mt-1.5 space-y-1 text-[11px] text-amber-100/90">
              {dupMatches.slice(0, 3).map((m) => (
                <li key={m.id}>
                  • <strong>{m.company_name}</strong> ({m.email || "no email"}) — {m.match_reason}
                </li>
              ))}
            </ul>
            {!lead && !dupMatches.some((m) => m.match_reason.toLowerCase().includes("email")) && (
              <label className="mt-2 flex items-center gap-2 text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowCompanyDup}
                  onChange={(e) => setAllowCompanyDup(e.target.checked)}
                />
                Add as a separate contact under this same company
              </label>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label>Company Name *</Label>
              <Input {...register("company_name")} placeholder="e.g. Solstice Sound & Wellness" />
              {errors.company_name && (
                <p className="text-[11px] text-rose-400 mt-0.5">{errors.company_name.message}</p>
              )}
            </div>
            <div>
              <Label>Company Website</Label>
              <Input {...register("company_website")} placeholder="https://company.com" />
            </div>
            <div>
              <Label>Contact Name</Label>
              <Input {...register("contact_name")} placeholder="e.g. Elena Vance" />
            </div>
            <div>
              <Label>Job Title / Role</Label>
              <Input {...register("job_title")} placeholder="e.g. Purchasing Manager" />
            </div>
            <div>
              <Label>Email Address</Label>
              <Input {...register("email")} placeholder="buyer@company.com" />
              {errors.email && (
                <p className="text-[11px] text-rose-400 mt-0.5">{errors.email.message}</p>
              )}
            </div>
            <div>
              <Label>Phone Number</Label>
              <Input {...register("phone")} placeholder="+1 (512) 555-0142" />
            </div>
            <div>
              <Label>Target Country *</Label>
              <Input {...register("country")} placeholder="United States" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>State / Region</Label>
                <Input {...register("state")} placeholder="California" />
              </div>
              <div>
                <Label>City</Label>
                <Input {...register("city")} placeholder="Los Angeles" />
              </div>
            </div>
            <div>
              <Label>Buyer Type</Label>
              <SelectNative {...register("buyer_type")}>
                <option value="">Select buyer type</option>
                {BUYER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <Label>Industry</Label>
              <Input {...register("industry")} placeholder="Wellness & Home Decor" />
            </div>
            <div>
              <Label>Product Interest</Label>
              <Input {...register("product_interest")} placeholder="Hand-Hammered Singing Bowls" />
            </div>
            <div>
              <Label>Lead Source</Label>
              <Input {...register("lead_source")} placeholder="Google / LinkedIn / Maps" />
            </div>
            <div>
              <Label>Outreach Status</Label>
              <SelectNative {...register("outreach_status")}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <Label>Lead Score (0–100)</Label>
              <Input type="number" min={0} max={100} {...register("lead_score")} />
            </div>
          </div>

          <div>
            <Label>Research Notes</Label>
            <Textarea
              {...register("notes")}
              rows={3}
              placeholder="Product assortment observations, MOQ notes, or trade show context..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : lead ? "Save Changes" : "Create Lead"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

