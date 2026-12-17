import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Compass,
  FileSpreadsheet,
  FileText,
  MailCheck,
  MessageSquare,
  Plus,
  Search,
  Send,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChartTooltip } from "@/components/ui/chart-tooltip";
import { EmptyState } from "@/components/ui/empty-state";
import { OutreachStatusBadge, ScoreBadge } from "@/components/leads/StatusBadge";
import { LeadFormDialog } from "@/components/leads/LeadFormDialog";
import { LeadDetailDrawer } from "@/components/leads/LeadDetailDrawer";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { DashboardOverview, Lead } from "@/types";

export function DashboardPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [drawerLeadId, setDrawerLeadId] = useState<number | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.getDashboardOverview();
      setData(res);
    } catch {
      toast({ title: "Failed to load Global Buyer Intelligence overview", variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="h-16 rounded-lg border border-slate-800/80 bg-[#0E1420] animate-pulse" />
        <div className="h-20 rounded-lg border border-slate-800/80 bg-[#0E1420] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-lg border border-slate-800/80 bg-[#0E1420] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 rounded-lg border border-slate-800/80 bg-[#0E1420] animate-pulse" />
          <div className="h-72 rounded-lg border border-slate-800/80 bg-[#0E1420] animate-pulse" />
        </div>
      </div>
    );
  }

  const { kpis, charts, recent_discoveries, recent_outreach, recent_activity, pending_tasks } = data;

  const statCards = [
    {
      label: "Total Discovered Leads",
      value: kpis.total_leads,
      sub: `${kpis.demo_leads} demo • ${kpis.live_leads} user added`,
      tag: kpis.demo_leads > 0 ? "INCLUDES DEMO" : undefined,
      tagVariant: "amber" as const,
      icon: Users,
      accent: "text-blue-400",
    },
    {
      label: "Verified Email Addresses",
      value: kpis.verified_emails,
      sub: `${kpis.total_leads ? Math.round((kpis.verified_emails / kpis.total_leads) * 100) : 0}% valid syntax/MX`,
      tag: undefined,
      tagVariant: "muted" as const,
      icon: MailCheck,
      accent: "text-emerald-400",
    },
    {
      label: "Potential Buyers",
      value: kpis.potential_buyers,
      sub: "Fit score ≥ 70 or Qualified+",
      tag: kpis.demo_leads > 0 ? "INCLUDES DEMO" : undefined,
      tagVariant: "amber" as const,
      icon: CheckCircle2,
      accent: "text-blue-400",
    },
    {
      label: "Outreach Emails Sent",
      value: kpis.emails_sent,
      sub: `${kpis.simulated_emails_count} simulated • ${kpis.live_emails_count} live Gmail`,
      tag: kpis.simulated_emails_count > 0 && kpis.live_emails_count === 0 ? "SIMULATED" : undefined,
      tagVariant: "amber" as const,
      icon: Send,
      accent: "text-indigo-400",
    },
    {
      label: "Replies Logged",
      value: kpis.replies_received,
      sub: `${kpis.simulated_replies_count} simulated • ${kpis.live_replies_count} live`,
      tag: kpis.simulated_replies_count > 0 && kpis.live_replies_count === 0 ? "SIMULATED" : undefined,
      tagVariant: "amber" as const,
      icon: MessageSquare,
      accent: "text-emerald-400",
    },
    {
      label: "Pipeline Conversion",
      value: `${kpis.conversion_rate}%`,
      sub: `${kpis.converted_count} converted • Interested/Sent`,
      tag: kpis.simulated_emails_count > 0 && kpis.live_emails_count === 0 ? "DEMO METRIC" : undefined,
      tagVariant: "amber" as const,
      icon: TrendingUp,
      accent: "text-emerald-400",
    },
  ];

  const workflowSteps = [
    {
      step: "01",
      label: "Discover Buyers",
      metric: `${kpis.total_leads} leads`,
      icon: Compass,
      route: "/discovery",
    },
    {
      step: "02",
      label: "Verify Emails",
      metric: `${kpis.verified_emails} valid`,
      icon: MailCheck,
      route: "/email-validation",
    },
    {
      step: "03",
      label: "AI Classify",
      metric: `${kpis.classified_count} scored`,
      icon: BrainCircuit,
      route: "/ai-classification",
    },
    {
      step: "04",
      label: "Outreach",
      metric:
        kpis.live_emails_count > 0
          ? `${kpis.emails_sent} sent`
          : `${kpis.emails_sent} simulated`,
      icon: Send,
      route: "/outreach",
    },
    {
      step: "05",
      label: "Track Replies",
      metric:
        kpis.live_replies_count > 0
          ? `${kpis.replies_received} replies`
          : `${kpis.replies_received} simulated`,
      icon: MessageSquare,
      route: "/outreach?tab=history",
    },
  ];

  const renderActivityIcon = (type: string) => {
    switch (type) {
      case "email_outreach":
        return <Send className="h-3.5 w-3.5 text-indigo-400" />;
      case "ai_classified":
        return <BrainCircuit className="h-3.5 w-3.5 text-blue-400" />;
      case "buyer_search":
        return <Search className="h-3.5 w-3.5 text-emerald-400" />;
      case "pdf_uploaded":
        return <FileText className="h-3.5 w-3.5 text-amber-400" />;
      default:
        return <Users className="h-3.5 w-3.5 text-blue-400" />;
    }
  };

  return (
    <div className="space-y-5">
      {/* Executive Header & Quick Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 rounded-lg border border-slate-800/90 bg-[#0E1420] px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-100">
              Global Buyer Intelligence — Export Command Center
            </h2>
            {kpis.demo_leads > 0 && (
              <Badge variant="amber">DEMO DATASET ({kpis.demo_leads} Seeded)</Badge>
            )}
            {kpis.simulated_emails_count > 0 && kpis.live_emails_count === 0 && (
              <Badge variant="muted">Outreach Metrics Simulated</Badge>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Corridor: India → United States (Singing Bowls, Brassware & Home Wellness) • All counts derived directly from SQLite.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button size="sm" onClick={() => navigate("/discovery")}>
            <Compass className="h-3.5 w-3.5" />
            Discover Buyers
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEditingLead(null);
              setAddOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Lead
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate("/ai-classification")}>
            <BrainCircuit className="h-3.5 w-3.5" />
            AI Classify
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate("/outreach")}>
            <Send className="h-3.5 w-3.5" />
            Outreach
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate("/import-export")}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Import CSV
          </Button>
        </div>
      </div>

      {/* Compact Visual Workflow Strip */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 mb-2.5 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Export Buyer Workflow
            </span>
            <span className="text-[11px] text-slate-500">
              Click any stage to open its module
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {workflowSteps.map((ws, idx) => {
              const Icon = ws.icon;
              return (
                <button
                  key={ws.step}
                  onClick={() => navigate(ws.route)}
                  className="group relative flex items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-[#0A0F1A] px-3 py-2.5 text-left transition-all duration-150 hover:border-blue-500/40 hover:bg-[#101829]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-400 group-hover:bg-blue-500/20">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-slate-500">STEP {ws.step}</div>
                      <div className="text-xs font-medium text-slate-100 truncate group-hover:text-blue-300">
                        {ws.label}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{ws.metric}</div>
                    </div>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-600 group-hover:text-blue-400 shrink-0" />
                  {idx < workflowSteps.length - 1 && (
                    <span className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rotate-45 border-t border-r border-slate-700 bg-[#0E1420] z-10" />
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* KPI Grid (3-across on 1280px laptops, 6-across on ultra-wide) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="transition-colors hover:border-slate-700/80">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">{stat.label}</span>
                  <Icon className={`h-4 w-4 shrink-0 ${stat.accent}`} />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <div className="text-2xl font-semibold tracking-tight text-slate-100 tabular-nums">
                    {stat.value}
                  </div>
                  {stat.tag && (
                    <Badge variant={stat.tagVariant} className="text-[10px] px-1.5 py-0">
                      {stat.tag}
                    </Badge>
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">{stat.sub}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lead Discovery Over Time</CardTitle>
              <CardDescription>Cumulative buyer pipeline growth (last 30 days)</CardDescription>
            </div>
            <Badge variant="blue">30D Trend</Badge>
          </CardHeader>
          <CardContent className="h-64">
            {charts.discovery_over_time.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No discovery history"
                description="Add leads or run Buyer Discovery to visualize pipeline growth."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.discovery_over_time}>
                  <defs>
                    <linearGradient id="discGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 10 }} minTickGap={24} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} width={32} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    name="Total Pipeline Leads"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#discGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Email Outreach Performance</CardTitle>
              <CardDescription>
                Sent, replies, and interested buyers (14 days)
              </CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              {kpis.simulated_emails_count > 0 && kpis.live_emails_count === 0 && (
                <Badge variant="amber">SIMULATED</Badge>
              )}
              <Badge variant="indigo">14D Activity</Badge>
            </div>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.outreach_performance}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="date" tick={{ fill: "#94a3b8", fontSize: 10 }} minTickGap={16} />
                <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} width={30} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="sent" name="Outreach Logged" fill="#3B82F6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="replied" name="Replies" fill="#6366F1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="interested" name="Interested" fill="#10B981" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Charts + Quality Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Leads by Target State / Country</CardTitle>
              <CardDescription>Top regional buyer concentration</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  charts.leads_by_state.length > 1
                    ? charts.leads_by_state
                    : charts.leads_by_country
                }
                layout="vertical"
                margin={{ left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 10 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: "#cbd5e1", fontSize: 10 }}
                  width={95}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Leads" fill="#3B82F6" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Leads by Industry</CardTitle>
              <CardDescription>Buyer verticals across target markets</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.leads_by_industry} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 10 }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fill: "#cbd5e1", fontSize: 10 }}
                  width={125}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Companies" fill="#6366F1" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lead Quality Distribution</CardTitle>
              <CardDescription>AI / Rule-based fit score tiers</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.quality_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="tier" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} width={28} allowDecimals={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Leads" radius={[4, 4, 0, 0]}>
                    {charts.quality_distribution.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 border-t border-slate-800 pt-2.5">
              {charts.quality_distribution.map((q) => (
                <div key={q.tier} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: q.color }} />
                    <span>{q.tier}</span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-200">{q.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Operational Grids: Discoveries, Outreach, Activity & Pending Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Activity (Real Database Events) */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-400" />
              <div>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>
                  Chronological log of actual database events (leads, AI runs, searches, outreach)
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-800/70 max-h-[360px] overflow-y-auto">
            {recent_activity.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Activity}
                  title="No database activity recorded"
                  description="Start by discovering buyers, validating emails, or running AI classification."
                />
              </div>
            ) : (
              recent_activity.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => {
                    if (ev.lead_id) {
                      setDrawerLeadId(ev.lead_id);
                    } else {
                      navigate(ev.route);
                    }
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-slate-800/35 transition-colors flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-800/80">
                      {renderActivityIcon(ev.type)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-slate-100 truncate">
                          {ev.title}
                        </span>
                        {ev.is_simulated && <Badge variant="amber">SIMULATED</Badge>}
                        {!ev.is_simulated && ev.is_demo && <Badge variant="amber">DEMO</Badge>}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{ev.detail}</p>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                    {formatDateTime(ev.timestamp)}
                  </span>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Pending Actionable Tasks */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Pending Pipeline Tasks</CardTitle>
              <CardDescription>Action items computed dynamically from live CRM state</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {pending_tasks.map((task) => (
              <button
                key={task.id}
                onClick={() => navigate(task.route)}
                className="w-full text-left rounded-md border border-slate-800 bg-[#0A0F1A] hover:border-blue-500/40 hover:bg-[#0F172A] p-3 transition-all duration-150"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-100">{task.title}</span>
                  <Badge
                    variant={
                      task.count === 0 ? "muted" : task.priority === "high" ? "amber" : "blue"
                    }
                    className="tabular-nums"
                  >
                    {task.count}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">{task.description}</p>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent Buyer Discoveries */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Buyer Discoveries</CardTitle>
              <CardDescription>Latest prospects added to CRM</CardDescription>
            </div>
            <Button size="sm" variant="ghost" onClick={() => navigate("/leads")}>
              View all <ArrowRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-800/70">
            {recent_discoveries.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="No buyer leads yet"
                  description="Add your first researched buyer or import a CSV."
                />
              </div>
            ) : (
              recent_discoveries.map((lead) => (
                <button
                  key={lead.id}
                  onClick={() => setDrawerLeadId(lead.id)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-800/35 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {lead.company_name}
                      </span>
                      {lead.is_demo && <Badge variant="amber">DEMO</Badge>}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {lead.city ? `${lead.city}, ${lead.state}` : lead.country} • {lead.buyer_type || "Buyer"}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <ScoreBadge score={lead.lead_score} />
                    <span className="text-[10px] text-slate-500">{formatDate(lead.date_discovered)}</span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Outreach Activity */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Outreach Activity</CardTitle>
              <CardDescription>
                Latest Gmail sends or Demo Simulation logs
              </CardDescription>
            </div>
            <Button size="sm" variant="ghost" onClick={() => navigate("/outreach?tab=history")}>
              Open History <ArrowRight className="h-3 w-3" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-800/70">
            {recent_outreach.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Send}
                  title="No outreach messages logged"
                  description="Compose an export outreach campaign to start tracking responses."
                />
              </div>
            ) : (
              recent_outreach.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setDrawerLeadId(item.lead_id)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-800/35 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-100 truncate">
                      {item.company_name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.mode !== "gmail_oauth" && <Badge variant="amber">SIMULATED</Badge>}
                      <Badge variant={item.delivery_status === "Sent" ? "emerald" : "blue"}>
                        {item.delivery_status}
                      </Badge>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{item.subject}</div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>{formatDateTime(item.sent_at)}</span>
                    <OutreachStatusBadge
                      status={item.reply_status === "None" ? "Contacted" : item.reply_status}
                    />
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <LeadFormDialog
        open={addOpen}
        onOpenChange={(o) => {
          setAddOpen(o);
          if (!o) setEditingLead(null);
        }}
        lead={editingLead}
        onSuccess={() => loadDashboard()}
      />

      <LeadDetailDrawer
        leadId={drawerLeadId}
        open={drawerLeadId !== null}
        onOpenChange={(o) => !o && setDrawerLeadId(null)}
        onLeadUpdated={() => loadDashboard()}
        onEditLead={(lead) => {
          setDrawerLeadId(null);
          setEditingLead(lead);
          setAddOpen(true);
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
            loadDashboard();
          } catch {
            toast({ title: "Failed to delete lead", variant: "error" });
          }
        }}
      />
    </div>
  );
}
