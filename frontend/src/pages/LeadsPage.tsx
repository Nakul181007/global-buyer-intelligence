import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  MailCheck,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, SelectNative } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { LeadDetailDrawer } from "@/components/leads/LeadDetailDrawer";
import {
  OutreachStatusBadge,
  ScoreBadge,
  ValidationStatusBadge,
} from "@/components/leads/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { BUYER_TYPES, LEAD_STATUSES, VALIDATION_STATUSES, type Lead } from "@/types";

export function LeadsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState("All");
  const [validationFilter, setValidationFilter] = useState(
    searchParams.get("validation") || "All"
  );
  const [buyerTypeFilter, setBuyerTypeFilter] = useState("All");
  const [countryFilter, setCountryFilter] = useState("All");
  const [countries, setCountries] = useState<string[]>([]);
  const [demoFilter, setDemoFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_discovered");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selectedIds, setSelectedIds] = useState<Record<number, boolean>>({});
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [drawerLeadId, setDrawerLeadId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("Qualified");
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    const qsSearch = searchParams.get("search");
    if (qsSearch !== null) {
      setSearch(qsSearch);
      setPage(1);
    }
    const qsVal = searchParams.get("validation");
    if (qsVal !== null) {
      setValidationFilter(qsVal);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    api
      .getLeadFilterMeta()
      .then((m) => setCountries(m.countries))
      .catch(() => {});
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await api.listLeads({
        search: search.trim() || undefined,
        status: statusFilter,
        validation_status: validationFilter,
        buyer_type: buyerTypeFilter,
        country: countryFilter,
        demo_filter: demoFilter,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setLeads(res.items);
      setTotal(res.total);
      setTotalPages(res.total_pages);
    } catch {
      toast({ title: "Failed to load leads", variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads();
    }, 180);
    return () => clearTimeout(timer);
  }, [search, statusFilter, validationFilter, buyerTypeFilter, countryFilter, demoFilter, sortBy, sortDir, page]);

  const selectedIdList = useMemo(
    () =>
      Object.entries(selectedIds)
        .filter(([, checked]) => checked)
        .map(([id]) => Number(id)),
    [selectedIds]
  );

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("desc");
    }
  };

  const handleBulkAction = async (
    action: "delete" | "update_status" | "validate_emails" | "classify_ai"
  ) => {
    if (selectedIdList.length === 0) return;
    setBulkBusy(true);
    try {
      await api.bulkLeadAction({
        lead_ids: selectedIdList,
        action,
        outreach_status: action === "update_status" ? bulkStatus : undefined,
      });
      toast({
        title: "Bulk operation complete",
        description: `Processed ${selectedIdList.length} selected lead(s).`,
        variant: "success",
      });
      if (action === "delete") setSelectedIds({});
      setBulkDeleteConfirm(false);
      fetchLeads();
    } catch {
      toast({ title: "Bulk action failed", variant: "error" });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteLead(deleteTarget.id);
      toast({ title: "Lead deleted", description: deleteTarget.company_name });
      setDeleteTarget(null);
      setDrawerLeadId(null);
      fetchLeads();
    } catch {
      toast({ title: "Could not delete lead", variant: "error" });
    }
  };

  const columns = useMemo<ColumnDef<Lead>[]>(
    () => [
      {
        id: "select",
        header: () => {
          const allChecked = leads.length > 0 && leads.every((l) => selectedIds[l.id]);
          return (
            <Checkbox
              checked={allChecked}
              onCheckedChange={(checked) => {
                const next = { ...selectedIds };
                leads.forEach((l) => {
                  next[l.id] = Boolean(checked);
                });
                setSelectedIds(next);
              }}
              aria-label="Select all visible leads"
            />
          );
        },
        cell: ({ row }) => (
          <Checkbox
            checked={Boolean(selectedIds[row.original.id])}
            onCheckedChange={(checked) =>
              setSelectedIds((prev) => ({ ...prev, [row.original.id]: Boolean(checked) }))
            }
            aria-label={`Select ${row.original.company_name}`}
          />
        ),
      },
      {
        accessorKey: "company_name",
        header: () => (
          <button
            onClick={() => toggleSort("company_name")}
            className="inline-flex items-center gap-1 hover:text-slate-100"
          >
            Company & Contact <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="min-w-[210px]">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setDrawerLeadId(l.id)}
                  className="font-medium text-slate-100 hover:text-blue-400 text-left truncate max-w-[210px]"
                >
                  {l.company_name}
                </button>
                {l.is_demo && <Badge variant="amber">DEMO</Badge>}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {l.contact_name || "No contact"} {l.job_title ? `• ${l.job_title}` : ""}
              </div>
              {l.company_website && (
                <a
                  href={l.company_website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[10px] text-blue-400/80 hover:text-blue-300 mt-0.5"
                >
                  {l.company_website.replace(/^https?:\/\//, "")}
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "email",
        header: "Contact Channels",
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="min-w-[180px] space-y-1">
              <div className="font-mono text-[11px] text-slate-200 truncate max-w-[200px]">
                {l.email || <span className="text-slate-500">No email</span>}
              </div>
              <div className="flex items-center gap-1.5">
                <ValidationStatusBadge status={l.email_validation_status} />
                {l.phone && (
                  <span className="text-[10px] text-slate-400 tabular-nums">{l.phone}</span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "city",
        header: () => (
          <button
            onClick={() => toggleSort("city")}
            className="inline-flex items-center gap-1 hover:text-slate-100"
          >
            Location <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="text-xs text-slate-300 whitespace-nowrap">
              <div>{[l.city, l.state].filter(Boolean).join(", ") || "—"}</div>
              <div className="text-[10px] text-slate-500">{l.country}</div>
            </div>
          );
        },
      },
      {
        accessorKey: "buyer_type",
        header: "Buyer Type & AI Fit",
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="min-w-[140px] space-y-1">
              <div className="text-xs text-slate-200">{l.buyer_type || "Unspecified"}</div>
              <div className="text-[10px] text-slate-400 truncate max-w-[160px]">
                {l.ai_classification || l.industry || "Unclassified"}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "lead_score",
        header: () => (
          <button
            onClick={() => toggleSort("lead_score")}
            className="inline-flex items-center gap-1 hover:text-slate-100"
          >
            Score <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => <ScoreBadge score={row.original.lead_score} />,
      },
      {
        accessorKey: "outreach_status",
        header: () => (
          <button
            onClick={() => toggleSort("outreach_status")}
            className="inline-flex items-center gap-1 hover:text-slate-100"
          >
            Status <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => <OutreachStatusBadge status={row.original.outreach_status} />,
      },
      {
        accessorKey: "date_discovered",
        header: () => (
          <button
            onClick={() => toggleSort("date_discovered")}
            className="inline-flex items-center gap-1 hover:text-slate-100"
          >
            Discovered <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
            <div>{formatDate(row.original.date_discovered)}</div>
            {row.original.last_contacted && (
              <div className="text-[10px] text-slate-500">
                Sent {formatDate(row.original.last_contacted)}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => setDrawerLeadId(row.original.id)}>
              View
            </Button>
          </div>
        ),
      },
    ],
    [leads, selectedIds, sortBy, sortDir]
  );

  const table = useReactTable({
    data: leads,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const exportUrl = api.getExportCsvUrl({
    lead_ids: selectedIdList.length > 0 ? selectedIdList.join(",") : undefined,
    status: statusFilter,
    validation_status: validationFilter,
    buyer_type: buyerTypeFilter,
    country: countryFilter,
    demo_filter: demoFilter,
  });

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Buyer CRM Database</h2>
          <p className="text-xs text-slate-400">
            Manage researched international buyers, deduplicate records, validate emails, and track outreach stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/import-export")}
          >
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </Button>
          <a href={exportUrl} download>
            <Button size="sm" variant="outline">
              <Download className="h-3.5 w-3.5" />
              {selectedIdList.length > 0
                ? `Export Selected (${selectedIdList.length})`
                : "Export Filtered CSV"}
            </Button>
          </a>
          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search company, contact, email, city, product..."
              className="pl-8"
            />
          </div>
          <SelectNative
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={validationFilter}
            onChange={(e) => {
              setValidationFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Email States</option>
            {VALIDATION_STATUSES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={buyerTypeFilter}
            onChange={(e) => {
              setBuyerTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Buyer Types</option>
            {BUYER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={demoFilter}
            onChange={(e) => {
              setDemoFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">Demo + Live Records</option>
            <option value="demo">Demo Records Only</option>
            <option value="live">User Added Only</option>
          </SelectNative>
        </CardContent>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIdList.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-blue-200">
            <span>{selectedIdList.length} lead(s) selected</span>
            <button
              onClick={() => setSelectedIds({})}
              className="text-[11px] text-blue-300/80 hover:text-white underline"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <SelectNative
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                className="w-36 h-7 text-[11px]"
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectNative>
              <Button
                size="sm"
                variant="secondary"
                disabled={bulkBusy}
                onClick={() => handleBulkAction("update_status")}
              >
                Set Status
              </Button>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => handleBulkAction("validate_emails")}
            >
              <MailCheck className="h-3.5 w-3.5" />
              Validate Emails
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={() => handleBulkAction("classify_ai")}
            >
              <BrainCircuit className="h-3.5 w-3.5" />
              AI Classify
            </Button>
            <Button
              size="sm"
              onClick={() => navigate(`/outreach?leadIds=${selectedIdList.join(",")}`)}
            >
              <Send className="h-3.5 w-3.5" />
              Send Outreach
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={bulkBusy}
              onClick={() => setBulkDeleteConfirm(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <Card>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading CRM records...</div>
          ) : leads.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Search}
                title="No leads match current filters"
                description="Try clearing search keywords or filters, or add a new researched buyer."
                action={
                  <Button
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("All");
                      setValidationFilter("All");
                      setBuyerTypeFilter("All");
                      setCountryFilter("All");
                      setDemoFilter("all");
                    }}
                  >
                    Reset Filters
                  </Button>
                }
              />
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                {table.getHeaderGroups().map((hg) => (
                  <tr
                    key={hg.id}
                    className="border-b border-slate-800 bg-[#0A0F1A] text-[11px] font-semibold uppercase tracking-wider text-slate-400"
                  >
                    {hg.headers.map((header) => (
                      <th key={header.id} className="px-3.5 py-2.5 whitespace-nowrap">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-3.5 py-2.5 align-top">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800/80 text-xs text-slate-400">
          <div className="tabular-nums">
            Showing {leads.length} of {total} total leads (Page {page} of {totalPages})
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      <LeadFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        lead={editingLead}
        onSuccess={() => fetchLeads()}
      />

      <LeadDetailDrawer
        leadId={drawerLeadId}
        open={drawerLeadId !== null}
        onOpenChange={(o) => !o && setDrawerLeadId(null)}
        onLeadUpdated={() => fetchLeads()}
        onEditLead={(lead) => {
          setDrawerLeadId(null);
          setEditingLead(lead);
          setFormOpen(true);
        }}
        onDeleteLead={(lead) => setDeleteTarget(lead)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Buyer Lead"
        description={`Are you sure you want to permanently remove ${deleteTarget?.company_name}? Associated outreach logs will also be removed.`}
        confirmLabel="Delete Lead"
        onConfirm={handleDeleteSingle}
      />

      <ConfirmDialog
        open={bulkDeleteConfirm}
        onOpenChange={setBulkDeleteConfirm}
        title="Delete Selected Leads"
        description={`Permanently delete ${selectedIdList.length} selected lead(s) from the database?`}
        confirmLabel="Delete All Selected"
        loading={bulkBusy}
        onConfirm={() => handleBulkAction("delete")}
      />
    </div>
  );
}

