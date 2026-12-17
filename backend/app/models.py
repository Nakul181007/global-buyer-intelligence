from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    normalized_name = Column(String(255), nullable=False, index=True)
    domain = Column(String(255), nullable=True, index=True)
    website = Column(String(500), nullable=True)
    industry = Column(String(150), nullable=True, index=True)
    buyer_type = Column(String(100), nullable=True, index=True)
    country = Column(String(100), nullable=False, default="United States", index=True)
    state = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    company_size = Column(String(64), nullable=True)
    description = Column(Text, nullable=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    leads = relationship("Lead", back_populates="company")


class Lead(Base):
    __tablename__ = "leads"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="SET NULL"), nullable=True, index=True)

    contact_name = Column(String(200), nullable=True)
    job_title = Column(String(200), nullable=True)
    company_name = Column(String(255), nullable=False, index=True)
    normalized_company = Column(String(255), nullable=False, index=True)
    company_website = Column(String(500), nullable=True)
    normalized_domain = Column(String(255), nullable=True, index=True)

    email = Column(String(320), nullable=True)
    normalized_email = Column(String(320), nullable=True, index=True)
    phone = Column(String(64), nullable=True)

    country = Column(String(100), nullable=False, default="United States", index=True)
    state = Column(String(100), nullable=True, index=True)
    city = Column(String(100), nullable=True, index=True)

    industry = Column(String(150), nullable=True, index=True)
    buyer_type = Column(String(100), nullable=True, index=True)
    product_interest = Column(String(255), nullable=True)
    lead_source = Column(String(150), nullable=True, default="Manual Research")

    email_validation_status = Column(String(32), nullable=False, default="Unknown", index=True)
    email_validation_detail = Column(Text, nullable=True)
    email_validated_at = Column(DateTime(timezone=True), nullable=True)

    ai_classification = Column(String(120), nullable=True)
    ai_is_business = Column(Boolean, nullable=True)
    ai_buyer_category = Column(String(100), nullable=True)
    ai_relevant = Column(Boolean, nullable=True)
    ai_summary = Column(Text, nullable=True)
    ai_why_relevant = Column(Text, nullable=True)
    ai_next_action = Column(Text, nullable=True)

    lead_score = Column(Integer, nullable=False, default=50, index=True)
    outreach_status = Column(String(40), nullable=False, default="New", index=True)

    date_discovered = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    last_contacted = Column(DateTime(timezone=True), nullable=True)
    notes = Column(Text, nullable=True)
    is_demo = Column(Boolean, nullable=False, default=False, index=True)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    company = relationship("Company", back_populates="leads")
    email_history = relationship("EmailHistory", back_populates="lead", cascade="all, delete-orphan")
    ai_classifications = relationship("AIClassification", back_populates="lead", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_leads_company_city", "normalized_company", "city"),
    )


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id = Column(Integer, primary_key=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False, unique=True)
    content_type = Column(String(120), nullable=False)
    size_bytes = Column(Integer, nullable=False)
    file_path = Column(String(500), nullable=False)
    purpose = Column(String(64), nullable=False, default="pitch_deck")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class EmailTemplate(Base):
    __tablename__ = "email_templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False, default="Export Outreach")
    subject = Column(String(500), nullable=False)
    body = Column(Text, nullable=False)
    is_default = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Campaign(Base):
    __tablename__ = "campaigns"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    product_name = Column(String(255), nullable=False, default="Hand-Hammered Singing Bowls")
    target_country = Column(String(100), nullable=False, default="United States")
    status = Column(String(50), nullable=False, default="Draft")
    subject_template = Column(String(500), nullable=False)
    body_template = Column(Text, nullable=False)
    attachment_id = Column(Integer, ForeignKey("uploaded_files.id", ondelete="SET NULL"), nullable=True)
    total_recipients = Column(Integer, nullable=False, default=0)
    sent_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    attachment = relationship("UploadedFile")
    emails = relationship("EmailHistory", back_populates="campaign")


class EmailHistory(Base):
    __tablename__ = "email_history"

    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    campaign_id = Column(Integer, ForeignKey("campaigns.id", ondelete="SET NULL"), nullable=True, index=True)

    recipient_email = Column(String(320), nullable=False, index=True)
    subject = Column(String(500), nullable=False)
    body_rendered = Column(Text, nullable=False)
    sender_name = Column(String(200), nullable=False)
    sender_email = Column(String(320), nullable=False)
    attachment_filename = Column(String(255), nullable=True)

    mode = Column(String(40), nullable=False, default="demo_simulation")
    delivery_status = Column(String(40), nullable=False, default="Demo Logged", index=True)
    reply_status = Column(String(40), nullable=False, default="None", index=True)
    message_id = Column(String(255), nullable=True)
    error_message = Column(Text, nullable=True)

    sent_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    replied_at = Column(DateTime(timezone=True), nullable=True)

    lead = relationship("Lead", back_populates="email_history")
    campaign = relationship("Campaign", back_populates="emails")


class SearchHistory(Base):
    __tablename__ = "search_history"

    id = Column(Integer, primary_key=True, index=True)
    query_name = Column(String(255), nullable=True)
    product_keyword = Column(String(255), nullable=False)
    target_country = Column(String(100), nullable=False, default="United States")
    state_region = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    buyer_type = Column(String(100), nullable=True)
    industry = Column(String(150), nullable=True)
    company_size = Column(String(64), nullable=True)
    contact_role = Column(String(150), nullable=True)
    is_saved = Column(Boolean, nullable=False, default=False, index=True)
    results_count = Column(Integer, nullable=False, default=0)
    source_mode = Column(String(80), nullable=False, default="manual_research_and_directory")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class AIClassification(Base):
    __tablename__ = "ai_classifications"

    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id", ondelete="CASCADE"), nullable=False, index=True)
    provider_mode = Column(String(50), nullable=False)
    model_name = Column(String(100), nullable=False)
    is_business = Column(Boolean, nullable=False, default=True)
    is_relevant = Column(Boolean, nullable=False, default=True)
    buyer_category = Column(String(100), nullable=False)
    relevance_score = Column(Integer, nullable=False)
    qualification_summary = Column(Text, nullable=False)
    why_relevant = Column(Text, nullable=False)
    recommended_next_action = Column(Text, nullable=False)
    raw_context = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    lead = relationship("Lead", back_populates="ai_classifications")


class UserSetting(Base):
    __tablename__ = "user_settings"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(255), nullable=False, default="Artisan Craft Exports India")
    exporter_country = Column(String(100), nullable=False, default="India")
    default_product = Column(String(255), nullable=False, default="Hand-Hammered Singing Bowls & Wellness Decor")
    sender_name = Column(String(200), nullable=False, default="Aarav Mehta")
    sender_email = Column(String(320), nullable=False, default="exports@artisancraftindia.example")
    gmail_connected = Column(Boolean, nullable=False, default=False)
    gmail_connected_email = Column(String(320), nullable=True)
    gmail_token_json = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

