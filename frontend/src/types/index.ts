export const LEAD_STATUSES = [
  "New",
  "Researched",
  "Qualified",
  "Contacted",
  "Replied",
  "Interested",
  "Not Interested",
  "Converted",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const VALIDATION_STATUSES = ["Valid", "Invalid", "Risky", "Unknown"] as const;
export type ValidationStatus = (typeof VALIDATION_STATUSES)[number];

export const BUYER_TYPES = [
  "Importer",
  "Distributor",
  "Wholesaler",
  "Retailer",
  "Showroom",
  "Wellness store",
  "Purchasing manager",
  "Gift shop",
  "Other",
] as const;

export interface Lead {
  id: number;
  company_id?: number | null;
  contact_name?: string | null;
  job_title?: string | null;
  company_name: string;
  company_website?: string | null;
  email?: string | null;
  phone?: string | null;
  country: string;
  state?: string | null;
  city?: string | null;
  industry?: string | null;
  buyer_type?: string | null;
  product_interest?: string | null;
  lead_source?: string | null;
  email_validation_status: ValidationStatus;
  email_validation_detail?: string | null;
  email_validated_at?: string | null;
  ai_classification?: string | null;
  ai_is_business?: boolean | null;
  ai_buyer_category?: string | null;
  ai_relevant?: boolean | null;
  ai_summary?: string | null;
  ai_why_relevant?: string | null;
  ai_next_action?: string | null;
  lead_score: number;
  outreach_status: LeadStatus;
  date_discovered: string;
  last_contacted?: string | null;
  notes?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadListResponse {
  items: Lead[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface DuplicateMatch {
  id: number;
  company_name: string;
  contact_name?: string | null;
  email?: string | null;
  city?: string | null;
  match_reason: string;
}

export interface ResearchLink {
  platform: string;
  title: string;
  description: string;
  url: string;
  query_used: string;
}

export interface SourceConnectorStatus {
  id: string;
  name: string;
  type: string;
  status: "active" | "not_configured";
  description: string;
  required_env_var?: string | null;
}

export interface DiscoveryMatch {
  lead: Lead;
  match_score: number;
  match_reasons: string[];
}

export interface DiscoverySearchResponse {
  search_id: number;
  research_links: ResearchLink[];
  directory_matches: DiscoveryMatch[];
  connectors: SourceConnectorStatus[];
  notice: string;
}

export interface SearchHistoryItem {
  id: number;
  query_name?: string | null;
  product_keyword: string;
  target_country: string;
  state_region?: string | null;
  city?: string | null;
  buyer_type?: string | null;
  industry?: string | null;
  company_size?: string | null;
  contact_role?: string | null;
  is_saved: boolean;
  results_count: number;
  source_mode: string;
  created_at: string;
}

export interface AIClassificationResult {
  id?: number | null;
  lead_id?: number | null;
  company_name?: string | null;
  provider_mode: string;
  model_name: string;
  is_business: boolean;
  is_relevant: boolean;
  buyer_category: string;
  relevance_score: number;
  qualification_summary: string;
  why_relevant: string;
  recommended_next_action: string;
  created_at?: string | null;
}

export interface EmailValidationResult {
  email: string;
  normalized_email: string;
  status: ValidationStatus;
  syntax_valid: boolean;
  domain?: string | null;
  has_mx_record?: boolean | null;
  mx_hosts: string[];
  is_role_based: boolean;
  is_disposable: boolean;
  is_duplicate_in_db: boolean;
  duplicate_lead_id?: number | null;
  detail: string;
}

export interface EmailTemplate {
  id: number;
  name: string;
  category: string;
  subject: string;
  body: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface UploadedAttachment {
  id: number;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  purpose: string;
  created_at: string;
}

export interface OutreachPreviewRecipient {
  lead_id: number;
  company_name: string;
  contact_name?: string | null;
  email?: string | null;
  email_validation_status: string;
  already_contacted: boolean;
  can_send: boolean;
  skip_reason?: string | null;
  rendered_subject: string;
  rendered_body: string;
}

export interface EmailHistoryRecord {
  id: number;
  lead_id: number;
  campaign_id?: number | null;
  recipient_email: string;
  subject: string;
  body_rendered: string;
  sender_name: string;
  sender_email: string;
  attachment_filename?: string | null;
  mode: string;
  delivery_status: string;
  reply_status: "None" | "Replied" | "Interested" | "Not Interested";
  message_id?: string | null;
  error_message?: string | null;
  sent_at: string;
  replied_at?: string | null;
  company_name?: string | null;
  contact_name?: string | null;
}

export interface CampaignRecord {
  id: number;
  name: string;
  product_name: string;
  target_country: string;
  status: string;
  subject_template: string;
  body_template: string;
  attachment_id?: number | null;
  total_recipients: number;
  sent_count: number;
  created_at: string;
}

export interface UserSettingsData {
  company_name: string;
  exporter_country: string;
  default_product: string;
  sender_name: string;
  sender_email: string;
  gmail_connected: boolean;
  gmail_connected_email?: string | null;
  gemini_configured: boolean;
  gmail_oauth_configured: boolean;
  database_dialect: string;
  demo_leads_count: number;
  total_leads_count: number;
}

export interface DashboardOverview {
  kpis: {
    total_leads: number;
    demo_leads: number;
    live_leads: number;
    verified_emails: number;
    classified_count: number;
    potential_buyers: number;
    emails_sent: number;
    simulated_emails_count: number;
    live_emails_count: number;
    replies_received: number;
    simulated_replies_count: number;
    live_replies_count: number;
    converted_count: number;
    conversion_rate: number;
  };
  charts: {
    discovery_over_time: { date: string; discovered: number; cumulative: number }[];
    leads_by_country: { name: string; count: number }[];
    leads_by_state: { name: string; count: number }[];
    leads_by_industry: { name: string; count: number }[];
    outreach_performance: { date: string; sent: number; replied: number; interested: number }[];
    quality_distribution: { tier: string; count: number; color: string }[];
  };
  recent_discoveries: Lead[];
  recent_outreach: {
    id: number;
    lead_id: number;
    company_name: string;
    contact_name?: string | null;
    recipient_email: string;
    subject: string;
    delivery_status: string;
    reply_status: string;
    mode: string;
    sent_at: string;
  }[];
  recent_activity: {
    id: string;
    type: string;
    title: string;
    detail: string;
    timestamp: string;
    lead_id?: number | null;
    is_demo: boolean;
    is_simulated: boolean;
    route: string;
  }[];
  pending_tasks: {
    id: string;
    title: string;
    description: string;
    count: number;
    priority: string;
    route: string;
  }[];
}

