import type {
  AIClassificationResult,
  CampaignRecord,
  DashboardOverview,
  DiscoverySearchResponse,
  DuplicateMatch,
  EmailHistoryRecord,
  EmailTemplate,
  EmailValidationResult,
  Lead,
  LeadListResponse,
  OutreachPreviewRecipient,
  SearchHistoryItem,
  SourceConnectorStatus,
  UploadedAttachment,
  UserSettingsData,
} from "@/types";

const API_BASE = "/api";

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = await res.text();
    }
    const detail = (payload as { detail?: unknown })?.detail ?? payload;
    const message =
      typeof detail === "string"
        ? detail
        : typeof detail === "object" && detail !== null && "message" in detail
          ? String((detail as { message: unknown }).message)
          : `Request failed with status ${res.status}`;
    throw new ApiError(message, res.status, detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Dashboard
  getDashboardOverview: () => request<DashboardOverview>("/dashboard/overview"),

  // Discovery
  getConnectors: () => request<SourceConnectorStatus[]>("/discovery/connectors"),
  searchBuyers: (body: {
    product_keyword: string;
    target_country: string;
    state_region?: string;
    city?: string;
    buyer_type?: string;
    industry?: string;
    company_size?: string;
    contact_role?: string;
    save_search?: boolean;
    log_history?: boolean;
    query_name?: string;
  }) =>
    request<DiscoverySearchResponse>("/discovery/search", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getSearchHistory: (savedOnly = false) =>
    request<SearchHistoryItem[]>(`/discovery/history?saved_only=${savedOnly}`),
  toggleSaveSearch: (id: number) =>
    request<SearchHistoryItem>(`/discovery/history/${id}/toggle-save`, { method: "PATCH" }),
  deleteSearchHistory: (id: number) =>
    request<{ deleted: boolean }>(`/discovery/history/${id}`, { method: "DELETE" }),

  // Leads CRM
  getLeadFilterMeta: () =>
    request<{ countries: string[]; industries: string[]; buyer_types: string[] }>("/leads/filters/meta"),
  listLeads: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== "All") {
        qs.set(k, String(v));
      }
    });
    return request<LeadListResponse>(`/leads?${qs.toString()}`);
  },
  getLeadDetail: (id: number) =>
    request<{
      lead: Lead;
      email_history: EmailHistoryRecord[];
      ai_history: AIClassificationResult[];
    }>(`/leads/${id}`),
  checkDuplicate: (body: {
    email?: string;
    company_name?: string;
    company_website?: string;
    city?: string;
    exclude_lead_id?: number;
  }) =>
    request<{ has_duplicate: boolean; matches: DuplicateMatch[] }>("/leads/check-duplicate", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createLead: (body: Partial<Lead> & { allow_duplicate_company?: boolean }) =>
    request<Lead>("/leads", { method: "POST", body: JSON.stringify(body) }),
  updateLead: (id: number, body: Partial<Lead>) =>
    request<Lead>(`/leads/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteLead: (id: number) => request<{ deleted: boolean }>(`/leads/${id}`, { method: "DELETE" }),
  bulkLeadAction: (body: {
    lead_ids: number[];
    action: "delete" | "update_status" | "validate_emails" | "classify_ai";
    outreach_status?: string;
    export_product?: string;
  }) =>
    request<Record<string, unknown>>("/leads/bulk-action", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // AI Classification
  getAiStatus: () =>
    request<{
      gemini_configured: boolean;
      provider_mode: string;
      model_name: string;
      notice: string;
    }>("/ai/status"),
  classifyLead: (body: {
    lead_id?: number;
    export_product: string;
    target_market: string;
    company_name?: string;
    contact_name?: string;
    job_title?: string;
    website?: string;
    industry?: string;
    buyer_type?: string;
    notes?: string;
    save_to_lead?: boolean;
  }) => request<AIClassificationResult>("/ai/classify", { method: "POST", body: JSON.stringify(body) }),
  classifyBulk: (body: { lead_ids: number[]; export_product: string; target_market: string }) =>
    request<AIClassificationResult[]>("/ai/classify-bulk", { method: "POST", body: JSON.stringify(body) }),
  getAiHistory: () => request<AIClassificationResult[]>("/ai/history"),

  // Email Validation
  validateEmails: (emails: string[], checkMx = true) =>
    request<EmailValidationResult[]>("/validation/check", {
      method: "POST",
      body: JSON.stringify({ emails, check_mx: checkMx }),
    }),
  validateCrmLeads: (leadIds?: number[], onlyUnknown = false, checkMx = true) =>
    request<{
      processed: number;
      summary: Record<string, number>;
      results: { id: number; company_name: string; email?: string; status: string; detail: string }[];
    }>("/validation/leads", {
      method: "POST",
      body: JSON.stringify({
        lead_ids: leadIds ?? null,
        only_unknown: onlyUnknown,
        check_mx: checkMx,
      }),
    }),

  // Outreach
  getTemplates: () => request<EmailTemplate[]>("/outreach/templates"),
  createTemplate: (body: {
    name: string;
    category: string;
    subject: string;
    body: string;
    is_default?: boolean;
  }) => request<EmailTemplate>("/outreach/templates", { method: "POST", body: JSON.stringify(body) }),
  deleteTemplate: (id: number) =>
    request<{ deleted: boolean }>(`/outreach/templates/${id}`, { method: "DELETE" }),

  getAttachments: () => request<UploadedAttachment[]>("/outreach/attachments"),
  uploadAttachment: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<UploadedAttachment>("/outreach/attachments", { method: "POST", body: fd });
  },
  deleteAttachment: (id: number) =>
    request<{ deleted: boolean }>(`/outreach/attachments/${id}`, { method: "DELETE" }),
  getAttachmentViewUrl: (id: number) => `${API_BASE}/outreach/attachments/${id}/view`,

  previewOutreach: (body: {
    lead_ids: number[];
    subject: string;
    body: string;
    product_name: string;
    sender_name?: string;
    attachment_id?: number | null;
    allow_already_contacted?: boolean;
  }) =>
    request<{
      mode: string;
      gmail_ready: boolean;
      sender_name: string;
      sender_email: string;
      attachment?: UploadedAttachment | null;
      eligible_count: number;
      skipped_count: number;
      recipients: OutreachPreviewRecipient[];
    }>("/outreach/preview", { method: "POST", body: JSON.stringify(body) }),

  sendOutreach: (body: {
    lead_ids: number[];
    subject: string;
    body: string;
    product_name: string;
    sender_name?: string;
    attachment_id?: number | null;
    allow_already_contacted?: boolean;
    campaign_name?: string;
    confirmed_by_user: boolean;
  }) =>
    request<{
      campaign_id: number;
      mode: string;
      sent_count: number;
      failed_count: number;
      skipped_count: number;
    }>("/outreach/send", { method: "POST", body: JSON.stringify(body) }),

  getEmailHistory: () => request<EmailHistoryRecord[]>("/outreach/history"),
  updateReplyStatus: (id: number, replyStatus: EmailHistoryRecord["reply_status"]) =>
    request<EmailHistoryRecord>(`/outreach/history/${id}/reply`, {
      method: "PATCH",
      body: JSON.stringify({ reply_status: replyStatus }),
    }),
  getCampaigns: () => request<CampaignRecord[]>("/outreach/campaigns"),

  // Import / Export
  previewCsvImport: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<{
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
    }>("/data/import/preview", { method: "POST", body: fd });
  },
  commitCsvImport: (body: {
    rows: Record<string, unknown>[];
    mapping: Record<string, string>;
    duplicate_policy: "skip" | "update";
    default_country: string;
    default_source: string;
  }) =>
    request<{
      imported: number;
      updated: number;
      skipped_duplicates: number;
      errors_count: number;
      errors: { row: number; reason: string }[];
    }>("/data/import/commit", { method: "POST", body: JSON.stringify(body) }),

  getExportCsvUrl: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== "All") qs.set(k, v);
    });
    return `${API_BASE}/data/export?${qs.toString()}`;
  },
  getSampleCsvUrl: () => `${API_BASE}/data/sample-template`,

  // Reports
  getReportsSummary: (params: Record<string, string | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== "All") qs.set(k, v);
    });
    return request<{
      metrics: {
        total_leads_discovered: number;
        demo_leads: number;
        valid_emails: number;
        valid_email_percentage: number;
        outreach_sent: number;
        simulated_emails_count: number;
        replies_received: number;
        simulated_replies_count: number;
        response_rate: number;
        interested_prospects: number;
        qualified_leads: number;
      };
      breakdowns: {
        by_country: { name: string; count: number }[];
        by_state: { name: string; count: number }[];
        by_buyer_category: { name: string; count: number }[];
        by_status: { name: string; count: number }[];
        by_validation: { name: string; count: number }[];
      };
    }>(`/reports/summary?${qs.toString()}`);
  },
  getOutreachReportCsvUrl: () => `${API_BASE}/reports/export-outreach-csv`,

  // Settings
  getSettings: () => request<UserSettingsData>("/settings"),
  updateSettings: (body: Partial<UserSettingsData>) =>
    request<UserSettingsData>("/settings", { method: "PATCH", body: JSON.stringify(body) }),
  getGmailAuthUrl: () => request<{ auth_url: string }>("/settings/gmail/auth-url"),
  disconnectGmail: () => request<{ disconnected: boolean }>("/settings/gmail/disconnect", { method: "POST" }),
};

