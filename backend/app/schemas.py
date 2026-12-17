from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


LEAD_STATUSES = [
    "New",
    "Researched",
    "Qualified",
    "Contacted",
    "Replied",
    "Interested",
    "Not Interested",
    "Converted",
]

VALIDATION_STATUSES = ["Valid", "Invalid", "Risky", "Unknown"]

BUYER_TYPES = [
    "Importer",
    "Distributor",
    "Wholesaler",
    "Retailer",
    "Showroom",
    "Wellness store",
    "Purchasing manager",
    "Other",
]


class LeadBase(BaseModel):
    contact_name: Optional[str] = None
    job_title: Optional[str] = None
    company_name: str = Field(..., min_length=1, max_length=255)
    company_website: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    country: str = Field(default="United States", min_length=1, max_length=100)
    state: Optional[str] = None
    city: Optional[str] = None
    industry: Optional[str] = None
    buyer_type: Optional[str] = None
    product_interest: Optional[str] = None
    lead_source: Optional[str] = "Manual Research"
    outreach_status: str = "New"
    lead_score: int = Field(default=50, ge=0, le=100)
    notes: Optional[str] = None
    is_demo: bool = False


class LeadCreate(LeadBase):
    allow_duplicate_company: bool = False


class LeadUpdate(BaseModel):
    contact_name: Optional[str] = None
    job_title: Optional[str] = None
    company_name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    company_website: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    country: Optional[str] = None
    state: Optional[str] = None
    city: Optional[str] = None
    industry: Optional[str] = None
    buyer_type: Optional[str] = None
    product_interest: Optional[str] = None
    lead_source: Optional[str] = None
    outreach_status: Optional[str] = None
    lead_score: Optional[int] = Field(default=None, ge=0, le=100)
    notes: Optional[str] = None


class LeadOut(BaseModel):
    id: int
    company_id: Optional[int] = None
    contact_name: Optional[str] = None
    job_title: Optional[str] = None
    company_name: str
    company_website: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    country: str
    state: Optional[str] = None
    city: Optional[str] = None
    industry: Optional[str] = None
    buyer_type: Optional[str] = None
    product_interest: Optional[str] = None
    lead_source: Optional[str] = None
    email_validation_status: str
    email_validation_detail: Optional[str] = None
    email_validated_at: Optional[datetime] = None
    ai_classification: Optional[str] = None
    ai_is_business: Optional[bool] = None
    ai_buyer_category: Optional[str] = None
    ai_relevant: Optional[bool] = None
    ai_summary: Optional[str] = None
    ai_why_relevant: Optional[str] = None
    ai_next_action: Optional[str] = None
    lead_score: int
    outreach_status: str
    date_discovered: datetime
    last_contacted: Optional[datetime] = None
    notes: Optional[str] = None
    is_demo: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class LeadListResponse(BaseModel):
    items: List[LeadOut]
    total: int
    page: int
    page_size: int
    total_pages: int


class BulkLeadActionRequest(BaseModel):
    lead_ids: List[int] = Field(..., min_length=1)
    action: Literal["delete", "update_status", "validate_emails", "classify_ai"]
    outreach_status: Optional[str] = None
    export_product: Optional[str] = "Singing Bowls & Wellness Decor"


class DuplicateCheckRequest(BaseModel):
    email: Optional[str] = None
    company_name: Optional[str] = None
    company_website: Optional[str] = None
    city: Optional[str] = None
    exclude_lead_id: Optional[int] = None


class DuplicateMatchOut(BaseModel):
    id: int
    company_name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    city: Optional[str] = None
    match_reason: str


class DuplicateCheckResponse(BaseModel):
    has_duplicate: bool
    matches: List[DuplicateMatchOut]


class DiscoverySearchRequest(BaseModel):
    product_keyword: str = Field(..., min_length=1)
    target_country: str = "United States"
    state_region: Optional[str] = None
    city: Optional[str] = None
    buyer_type: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None
    contact_role: Optional[str] = None
    save_search: bool = False
    log_history: bool = True
    query_name: Optional[str] = None


class ResearchLinkOut(BaseModel):
    platform: str
    title: str
    description: str
    url: str
    query_used: str


class SourceConnectorStatusOut(BaseModel):
    id: str
    name: str
    type: str
    status: Literal["active", "not_configured"]
    description: str
    required_env_var: Optional[str] = None


class DiscoveryMatchOut(BaseModel):
    lead: LeadOut
    match_score: int
    match_reasons: List[str]


class DiscoverySearchResponse(BaseModel):
    search_id: Optional[int] = None
    research_links: List[ResearchLinkOut]
    directory_matches: List[DiscoveryMatchOut]
    connectors: List[SourceConnectorStatusOut]
    notice: str


class SearchHistoryOut(BaseModel):
    id: int
    query_name: Optional[str] = None
    product_keyword: str
    target_country: str
    state_region: Optional[str] = None
    city: Optional[str] = None
    buyer_type: Optional[str] = None
    industry: Optional[str] = None
    company_size: Optional[str] = None
    contact_role: Optional[str] = None
    is_saved: bool
    results_count: int
    source_mode: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AIClassifyRequest(BaseModel):
    lead_id: Optional[int] = None
    export_product: str = "Singing Bowls & Home Wellness Decor"
    target_market: str = "United States"
    company_name: Optional[str] = None
    contact_name: Optional[str] = None
    job_title: Optional[str] = None
    website: Optional[str] = None
    industry: Optional[str] = None
    buyer_type: Optional[str] = None
    notes: Optional[str] = None
    save_to_lead: bool = True


class AIBulkClassifyRequest(BaseModel):
    lead_ids: List[int] = Field(..., min_length=1)
    export_product: str = "Singing Bowls & Home Wellness Decor"
    target_market: str = "United States"


class AIClassificationOut(BaseModel):
    id: Optional[int] = None
    lead_id: Optional[int] = None
    company_name: Optional[str] = None
    provider_mode: str
    model_name: str
    is_business: bool
    is_relevant: bool
    buyer_category: str
    relevance_score: int
    qualification_summary: str
    why_relevant: str
    recommended_next_action: str
    created_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class EmailValidationRequest(BaseModel):
    emails: List[str] = Field(..., min_length=1)
    check_mx: bool = True


class ValidateLeadsRequest(BaseModel):
    lead_ids: Optional[List[int]] = None
    only_unknown: bool = False
    check_mx: bool = True


class EmailValidationResultOut(BaseModel):
    email: str
    normalized_email: str
    status: Literal["Valid", "Invalid", "Risky", "Unknown"]
    syntax_valid: bool
    domain: Optional[str] = None
    has_mx_record: Optional[bool] = None
    mx_hosts: List[str] = []
    is_role_based: bool = False
    is_disposable: bool = False
    is_duplicate_in_db: bool = False
    duplicate_lead_id: Optional[int] = None
    detail: str


class EmailTemplateCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    category: str = "Export Outreach"
    subject: str = Field(..., min_length=1, max_length=500)
    body: str = Field(..., min_length=1)
    is_default: bool = False


class EmailTemplateOut(EmailTemplateCreate):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class OutreachPreviewRequest(BaseModel):
    lead_ids: List[int] = Field(..., min_length=1)
    subject: str = Field(..., min_length=1)
    body: str = Field(..., min_length=1)
    product_name: str = "Hand-Hammered Singing Bowls"
    sender_name: Optional[str] = None
    attachment_id: Optional[int] = None
    allow_already_contacted: bool = False


class OutreachPreviewRecipient(BaseModel):
    lead_id: int
    company_name: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    email_validation_status: str
    already_contacted: bool
    can_send: bool
    skip_reason: Optional[str] = None
    rendered_subject: str
    rendered_body: str


class OutreachSendRequest(OutreachPreviewRequest):
    campaign_name: Optional[str] = None
    confirmed_by_user: bool = False


class EmailHistoryOut(BaseModel):
    id: int
    lead_id: int
    campaign_id: Optional[int] = None
    recipient_email: str
    subject: str
    body_rendered: str
    sender_name: str
    sender_email: str
    attachment_filename: Optional[str] = None
    mode: str
    delivery_status: str
    reply_status: str
    message_id: Optional[str] = None
    error_message: Optional[str] = None
    sent_at: datetime
    replied_at: Optional[datetime] = None
    company_name: Optional[str] = None
    contact_name: Optional[str] = None

    model_config = {"from_attributes": True}


class EmailReplyUpdateRequest(BaseModel):
    reply_status: Literal["None", "Replied", "Interested", "Not Interested"]


class CampaignOut(BaseModel):
    id: int
    name: str
    product_name: str
    target_country: str
    status: str
    subject_template: str
    body_template: str
    attachment_id: Optional[int] = None
    total_recipients: int
    sent_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class UploadedFileOut(BaseModel):
    id: int
    original_filename: str
    content_type: str
    size_bytes: int
    purpose: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CSVImportRow(BaseModel):
    row_number: int
    data: Dict[str, Any]


class CSVImportCommitRequest(BaseModel):
    rows: List[Dict[str, Any]]
    mapping: Dict[str, str]
    duplicate_policy: Literal["skip", "update"] = "skip"
    default_country: str = "United States"
    default_source: str = "CSV Import"


class UserSettingUpdate(BaseModel):
    company_name: Optional[str] = None
    exporter_country: Optional[str] = None
    default_product: Optional[str] = None
    sender_name: Optional[str] = None
    sender_email: Optional[str] = None


class UserSettingOut(BaseModel):
    company_name: str
    exporter_country: str
    default_product: str
    sender_name: str
    sender_email: str
    gmail_connected: bool
    gmail_connected_email: Optional[str] = None
    gemini_configured: bool
    gmail_oauth_configured: bool
    database_dialect: str
    demo_leads_count: int
    total_leads_count: int

