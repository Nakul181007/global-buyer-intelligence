import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, MailCheck, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label, Textarea } from "@/components/ui/input";
import { ValidationStatusBadge } from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { EmailValidationResult } from "@/types";

export function EmailValidationPage() {
  const { toast } = useToast();
  const [rawEmails, setRawEmails] = useState(
    "elena.vance@solsticewellness.example\npurchasing@bayareazensupply.example\njordan.blake.invalid@@bad-domain\ninfo@peachtreeartisan.example"
  );
  const [checkMx, setCheckMx] = useState(true);
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState<EmailValidationResult[]>([]);

  const [crmBusy, setCrmBusy] = useState(false);
  const [crmSummary, setCrmSummary] = useState<{
    processed: number;
    summary: Record<string, number>;
    results: { id: number; company_name: string; email?: string; status: string; detail: string }[];
  } | null>(null);

  const handleCheck = async () => {
    const list = rawEmails
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) {
      toast({ title: "Enter at least one email address", variant: "warning" });
      return;
    }
    setChecking(true);
    try {
      const res = await api.validateEmails(list, checkMx);
      setResults(res);
      toast({
        title: "Email validation completed",
        description: `Checked ${res.length} address(es).`,
        variant: "success",
      });
    } catch {
      toast({ title: "Validation request failed", variant: "error" });
    } finally {
      setChecking(false);
    }
  };

  const handleValidateCrm = async (onlyUnknown: boolean) => {
    setCrmBusy(true);
    try {
      const res = await api.validateCrmLeads(undefined, onlyUnknown);
      setCrmSummary(res);
      toast({
        title: "CRM Leads Validated",
        description: `Updated ${res.processed} lead record(s).`,
        variant: "success",
      });
    } catch {
      toast({ title: "CRM validation failed", variant: "error" });
    } finally {
      setCrmBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest Technical Disclaimer */}
      <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 px-4 py-3 text-xs flex items-start gap-2.5 text-slate-300">
        <Info className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-100">Validation Accuracy Notice: </strong>
          Syntax verification, role/disposable domain detection, and DNS MX record lookups confirm email formatting and mail server configuration, but <strong>do not guarantee that a specific mailbox exists or that a message will be delivered</strong>.
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Manual / Bulk Paste Checker */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Single & Bulk Email Validator</CardTitle>
              <CardDescription>
                Paste one or more emails (comma or newline separated) for syntax, MX, and duplicate checks
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div>
              <Label>Email Addresses</Label>
              <Textarea
                value={rawEmails}
                onChange={(e) => setRawEmails(e.target.value)}
                rows={6}
                className="font-mono"
                placeholder="buyer@company.com"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={checkMx}
                onChange={(e) => setCheckMx(e.target.checked)}
              />
              Perform live DNS MX record lookup (for non-demo domains)
            </label>

            <Button onClick={handleCheck} disabled={checking}>
              <MailCheck className="h-4 w-4" />
              {checking ? "Validating..." : "Run Email Validation"}
            </Button>

            {results.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-800">
                {results.map((r, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-slate-800 bg-[#0A0F1A] p-3 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-medium text-slate-100">{r.email}</span>
                      <div className="flex items-center gap-1.5">
                        {r.is_duplicate_in_db && <Badge variant="indigo">Duplicate in CRM</Badge>}
                        {r.is_role_based && <Badge variant="amber">Role Inbox</Badge>}
                        <ValidationStatusBadge status={r.status} />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">{r.detail}</p>
                    {r.mx_hosts.length > 0 && (
                      <div className="text-[10px] font-mono text-slate-500">
                        MX: {r.mx_hosts.join(", ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* CRM Batch Validator */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>CRM Lead Database Verification</CardTitle>
              <CardDescription>
                Validate unverified ("Unknown") leads or re-check the entire CRM database
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => handleValidateCrm(true)} disabled={crmBusy}>
                <RefreshCw className="h-3.5 w-3.5" />
                Validate Unknown Leads Only
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleValidateCrm(false)}
                disabled={crmBusy}
              >
                <MailCheck className="h-3.5 w-3.5" />
                Re-Validate All CRM Leads
              </Button>
            </div>

            {crmSummary && (
              <div className="space-y-3 pt-2">
                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  {Object.entries(crmSummary.summary).map(([status, count]) => (
                    <div
                      key={status}
                      className="rounded-md border border-slate-800 bg-[#0A0F1A] p-2.5"
                    >
                      <div className="text-lg font-semibold tabular-nums text-slate-100">
                        {count}
                      </div>
                      <div className="text-[11px] text-slate-400">{status}</div>
                    </div>
                  ))}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70 border border-slate-800 rounded-md">
                  {crmSummary.results.map((item) => (
                    <div
                      key={item.id}
                      className="px-3 py-2 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-200 truncate">
                          {item.company_name}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 truncate">
                          {item.email || "No email"}
                        </div>
                      </div>
                      <ValidationStatusBadge status={item.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!crmSummary && (
              <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500 space-y-2">
                <div className="flex justify-center gap-4 text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Valid
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5 text-amber-400" /> Risky
                  </span>
                </div>
                <p>Click a button above to run batch verification and persist statuses to the database.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

