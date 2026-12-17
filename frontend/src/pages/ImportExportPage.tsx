import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { BUYER_TYPES, LEAD_STATUSES, VALIDATION_STATUSES } from "@/types";

export function ImportExportPage() {
  const { toast } = useToast();

  // Import state
  const [preview, setPreview] = useState<{
    filename: string;
    total_rows: number;
    headers: string[];
    target_fields: string[];
    suggested_mapping: Record<string, string>;
    rows: Record<string, string>[];
    preview_flags: {
      row: number;
      is_duplicate: boolean;
      duplicate_reason?: string | null;
      missing_company: boolean;
    }[];
  } | null>(null);

  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [duplicatePolicy, setDuplicatePolicy] = useState<"skip" | "update">("skip");
  const [defaultCountry, setDefaultCountry] = useState("United States");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    updated: number;
    skipped_duplicates: number;
    errors_count: number;
    errors: { row: number; reason: string }[];
  } | null>(null);

  // Export state
  const [expStatus, setExpStatus] = useState("All");
  const [expValidation, setExpValidation] = useState("All");
  const [expBuyerType, setExpBuyerType] = useState("All");
  const [expDemo, setExpDemo] = useState("all");

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = await api.previewCsvImport(file);
      setPreview(res);
      setMapping(res.suggested_mapping);
      setImportResult(null);
      toast({
        title: "CSV parsed for preview",
        description: `${res.total_rows} row(s) detected in ${res.filename}.`,
      });
    } catch (err: unknown) {
      toast({
        title: "CSV preview failed",
        description: err instanceof Error ? err.message : "Invalid CSV",
        variant: "error",
      });
    }
  };

  const handleCommitImport = async () => {
    if (!preview) return;
    setImporting(true);
    try {
      const res = await api.commitCsvImport({
        rows: preview.rows,
        mapping,
        duplicate_policy: duplicatePolicy,
        default_country: defaultCountry,
        default_source: `CSV Import (${preview.filename})`,
      });
      setImportResult(res);
      toast({
        title: "CSV Import Complete",
        description: `Imported ${res.imported}, updated ${res.updated}, skipped ${res.skipped_duplicates} duplicate(s).`,
        variant: "success",
      });
    } catch (err: unknown) {
      toast({
        title: "CSV import failed",
        description: err instanceof Error ? err.message : "Import error",
        variant: "error",
      });
    } finally {
      setImporting(false);
    }
  };

  const exportUrl = api.getExportCsvUrl({
    status: expStatus,
    validation_status: expValidation,
    buyer_type: expBuyerType,
    demo_filter: expDemo,
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* CSV Import Wizard */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>CSV Lead Import & Column Mapper</CardTitle>
              <CardDescription>
                Upload buyer lists, map CSV headers to CRM fields, preview duplicates, and import safely
              </CardDescription>
            </div>
            <a href={api.getSampleCsvUrl()} download>
              <Button size="sm" variant="outline">
                <Download className="h-3.5 w-3.5" />
                Sample CSV Template
              </Button>
            </a>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-700 bg-[#0A0F1A] hover:border-blue-500/50 hover:bg-[#0D1526] transition-colors p-6 cursor-pointer text-center">
              <Upload className="h-6 w-6 text-blue-400 mb-2" />
              <div className="text-xs font-medium text-slate-200">
                Click to upload a .csv file (up to 500 rows per batch)
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Tip: You can test with sample_data/us_singing_bowl_buyers_sample.csv
              </div>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
            </label>

            {preview && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4 text-blue-400" />
                    <span className="font-medium text-slate-100">{preview.filename}</span>
                    <Badge variant="blue">{preview.total_rows} rows</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SelectNative
                      value={duplicatePolicy}
                      onChange={(e) => setDuplicatePolicy(e.target.value as "skip" | "update")}
                      className="w-48"
                    >
                      <option value="skip">Skip Duplicate Leads</option>
                      <option value="update">Fill Empty Fields on Duplicates</option>
                    </SelectNative>
                    <Input
                      value={defaultCountry}
                      onChange={(e) => setDefaultCountry(e.target.value)}
                      className="w-36"
                      placeholder="Default country"
                    />
                  </div>
                </div>

                {/* Column Mapping Grid */}
                <div>
                  <Label>Column Mapping</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 rounded-lg border border-slate-800 bg-[#0A0F1A] p-3">
                    {preview.headers.map((header) => (
                      <div key={header} className="space-y-1">
                        <div className="text-[11px] font-mono text-slate-300 truncate">{header}</div>
                        <SelectNative
                          value={mapping[header] ?? ""}
                          onChange={(e) =>
                            setMapping((prev) => ({ ...prev, [header]: e.target.value }))
                          }
                        >
                          <option value="">— Ignore Column —</option>
                          {preview.target_fields.map((field) => (
                            <option key={field} value={field}>
                              {field}
                            </option>
                          ))}
                        </SelectNative>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Data Preview Table */}
                <div>
                  <Label>Data & Duplicate Preview (first 8 rows)</Label>
                  <div className="overflow-x-auto border border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#0A0F1A] border-b border-slate-800 text-[10px] uppercase text-slate-400">
                          <th className="px-3 py-2">Row</th>
                          <th className="px-3 py-2">Check</th>
                          {preview.headers.slice(0, 5).map((h) => (
                            <th key={h} className="px-3 py-2">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {preview.rows.slice(0, 8).map((row, idx) => {
                          const flag = preview.preview_flags[idx];
                          return (
                            <tr key={idx}>
                              <td className="px-3 py-2 text-slate-500 tabular-nums">{idx + 1}</td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                {flag?.is_duplicate ? (
                                  <Badge variant="amber">
                                    <AlertTriangle className="h-3 w-3" /> Duplicate
                                  </Badge>
                                ) : (
                                  <Badge variant="emerald">Ready</Badge>
                                )}
                              </td>
                              {preview.headers.slice(0, 5).map((h) => (
                                <td key={h} className="px-3 py-2 text-slate-300 max-w-[160px] truncate">
                                  {row[h] || "—"}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button onClick={handleCommitImport} disabled={importing}>
                    <CheckCircle2 className="h-4 w-4" />
                    {importing ? "Importing Rows..." : `Import ${preview.total_rows} Row(s) to CRM`}
                  </Button>
                </div>
              </div>
            )}

            {importResult && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs space-y-2">
                <div className="font-semibold text-emerald-200">Import Summary</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                  <div>Imported: <strong>{importResult.imported}</strong></div>
                  <div>Updated: <strong>{importResult.updated}</strong></div>
                  <div>Skipped Duplicates: <strong>{importResult.skipped_duplicates}</strong></div>
                  <div>Validation Errors: <strong>{importResult.errors_count}</strong></div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Filtered CSV Export */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Export Buyer Database</CardTitle>
              <CardDescription>
                Download filtered CRM slices as clean UTF-8 CSV reports
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div>
              <Label>Outreach Status</Label>
              <SelectNative value={expStatus} onChange={(e) => setExpStatus(e.target.value)}>
                <option value="All">All Statuses</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <Label>Email Validation Status</Label>
              <SelectNative
                value={expValidation}
                onChange={(e) => setExpValidation(e.target.value)}
              >
                <option value="All">All Email States</option>
                {VALIDATION_STATUSES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <Label>Buyer Type</Label>
              <SelectNative
                value={expBuyerType}
                onChange={(e) => setExpBuyerType(e.target.value)}
              >
                <option value="All">All Buyer Types</option>
                {BUYER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </SelectNative>
            </div>
            <div>
              <Label>Dataset Scope</Label>
              <SelectNative value={expDemo} onChange={(e) => setExpDemo(e.target.value)}>
                <option value="all">All Records (Demo + Live)</option>
                <option value="live">User Added / Imported Only</option>
                <option value="demo">Demo Seed Only</option>
              </SelectNative>
            </div>

            <a href={exportUrl} download className="block pt-2">
              <Button className="w-full">
                <Download className="h-4 w-4" />
                Download Filtered Leads CSV
              </Button>
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

