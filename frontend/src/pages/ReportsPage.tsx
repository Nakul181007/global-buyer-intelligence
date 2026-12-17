import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChartTooltip } from "@/components/ui/chart-tooltip";
import { SelectNative } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { BUYER_TYPES } from "@/types";

const COLORS = ["#3B82F6", "#10B981", "#6366F1", "#F59E0B", "#EC4899", "#64748B"];

export function ReportsPage() {
  const { toast } = useToast();
  const [country, setCountry] = useState("All");
  const [countries, setCountries] = useState<string[]>([]);
  const [buyerType, setBuyerType] = useState("All");
  const [demoFilter, setDemoFilter] = useState("all");
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getReportsSummary>> | null>(null);

  const loadReports = async () => {
    try {
      const res = await api.getReportsSummary({
        country,
        buyer_type: buyerType,
        demo_filter: demoFilter,
      });
      setData(res);
    } catch {
      toast({ title: "Failed to load analytics report", variant: "error" });
    }
  };

  useEffect(() => {
    api
      .getLeadFilterMeta()
      .then((m) => setCountries(m.countries))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadReports();
  }, [country, buyerType, demoFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-100">Export Reports & Analytics</h2>
          <p className="text-xs text-slate-400">
            Pipeline conversion, email deliverability readiness, and buyer category breakdowns
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectNative
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-36"
          >
            <option value="All">All Countries</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={buyerType}
            onChange={(e) => setBuyerType(e.target.value)}
            className="w-40"
          >
            <option value="All">All Buyer Types</option>
            {BUYER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectNative>
          <SelectNative
            value={demoFilter}
            onChange={(e) => setDemoFilter(e.target.value)}
            className="w-40"
          >
            <option value="all">Demo + Live</option>
            <option value="demo">Demo Only</option>
            <option value="live">Live Only</option>
          </SelectNative>
          <a href={api.getExportCsvUrl({ country, buyer_type: buyerType, demo_filter: demoFilter })} download>
            <Button size="sm" variant="outline">
              <Download className="h-3.5 w-3.5" />
              Leads CSV
            </Button>
          </a>
          <a href={api.getOutreachReportCsvUrl()} download>
            <Button size="sm">
              <Download className="h-3.5 w-3.5" />
              Outreach CSV
            </Button>
          </a>
        </div>
      </div>

      {!data ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-slate-800 bg-[#0E1420] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: "Total Leads Discovered",
                value: data.metrics.total_leads_discovered,
                badge: data.metrics.demo_leads > 0 ? `${data.metrics.demo_leads} DEMO` : undefined,
              },
              { label: "Valid Email %", value: `${data.metrics.valid_email_percentage}%` },
              {
                label: "Outreach Sent",
                value: data.metrics.outreach_sent,
                badge:
                  data.metrics.simulated_emails_count > 0
                    ? `${data.metrics.simulated_emails_count} SIMULATED`
                    : undefined,
              },
              {
                label: "Response Rate",
                value: `${data.metrics.response_rate}%`,
                badge: data.metrics.simulated_replies_count > 0 ? "SIMULATED" : undefined,
              },
              { label: "Qualified Leads", value: data.metrics.qualified_leads },
              { label: "Interested Prospects", value: data.metrics.interested_prospects },
              { label: "Valid Emails Count", value: data.metrics.valid_emails },
              {
                label: "Replies Logged",
                value: data.metrics.replies_received,
                badge: data.metrics.simulated_replies_count > 0 ? "SIMULATED" : undefined,
              },
            ].map((m) => (
              <Card key={m.label}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">{m.label}</span>
                    {m.badge && (
                      <Badge variant="amber" className="text-[10px] px-1.5 py-0">
                        {m.badge}
                      </Badge>
                    )}
                  </div>
                  <div className="text-2xl font-semibold text-slate-100 mt-1 tabular-nums">
                    {m.value}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Leads by Buyer Category</CardTitle>
                  <CardDescription>Importers, wholesalers, wellness stores & showrooms</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.breakdowns.by_buyer_category}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Leads" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Leads by Target State / Region</CardTitle>
                  <CardDescription>Geographic distribution across destination markets</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.breakdowns.by_state} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 10 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" tick={{ fill: "#cbd5e1", fontSize: 10 }} width={100} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Buyers" fill="#6366F1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Outreach Pipeline Funnel</CardTitle>
                  <CardDescription>Distribution across CRM stages</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.breakdowns.by_status}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="Leads" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Email Validation Health</CardTitle>
                  <CardDescription>Breakdown of Valid, Risky, Invalid, and Unknown emails</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="h-72 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.breakdowns.by_validation}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {data.breakdowns.by_validation.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

