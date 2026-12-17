import re
from typing import List, Optional, Tuple
from urllib.parse import urlparse
from sqlalchemy import or_
from sqlalchemy.orm import Session
from ..models import Company, Lead
from ..schemas import DuplicateMatchOut


def normalize_email(email: Optional[str]) -> Optional[str]:
    if not email:
        return None
    cleaned = email.strip().lower()
    return cleaned or None


def normalize_domain(website_or_domain: Optional[str]) -> Optional[str]:
    if not website_or_domain:
        return None
    val = website_or_domain.strip().lower()
    if not val:
        return None
    if "://" not in val:
        val = "https://" + val
    try:
        parsed = urlparse(val)
        host = parsed.netloc or parsed.path
        host = host.split(":")[0].strip()
        if host.startswith("www."):
            host = host[4:]
        return host or None
    except Exception:
        return None


def normalize_company_name(name: Optional[str]) -> str:
    if not name:
        return ""
    cleaned = name.strip().lower()
    cleaned = re.sub(r"\b(inc|llc|ltd|co|corp|corporation|company|lp|llp|pvt)\b\.?", "", cleaned)
    cleaned = re.sub(r"[^a-z0-9]+", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def find_duplicate_leads(
    db: Session,
    email: Optional[str] = None,
    company_name: Optional[str] = None,
    company_website: Optional[str] = None,
    city: Optional[str] = None,
    exclude_lead_id: Optional[int] = None,
) -> Tuple[bool, List[DuplicateMatchOut]]:
    norm_email = normalize_email(email)
    norm_domain = normalize_domain(company_website)
    norm_company = normalize_company_name(company_name)

    if not norm_email and not norm_domain and not norm_company:
        return False, []

    conditions = []
    if norm_email:
        conditions.append(Lead.normalized_email == norm_email)
    if norm_domain:
        conditions.append(Lead.normalized_domain == norm_domain)
    if norm_company:
        conditions.append(Lead.normalized_company == norm_company)

    query = db.query(Lead).filter(or_(*conditions))
    if exclude_lead_id is not None:
        query = query.filter(Lead.id != exclude_lead_id)

    candidates = query.all()
    matches: List[DuplicateMatchOut] = []
    for lead in candidates:
        reasons = []
        if norm_email and lead.normalized_email == norm_email:
            reasons.append("Exact normalized email match")
        if norm_domain and lead.normalized_domain == norm_domain:
            reasons.append("Matching company domain")
        if norm_company and lead.normalized_company == norm_company:
            if city and lead.city and city.strip().lower() == lead.city.strip().lower():
                reasons.append("Matching company name and city")
            else:
                reasons.append("Matching normalized company name")

        if reasons:
            matches.append(
                DuplicateMatchOut(
                    id=lead.id,
                    company_name=lead.company_name,
                    contact_name=lead.contact_name,
                    email=lead.email,
                    city=lead.city,
                    match_reason="; ".join(reasons),
                )
            )

    return len(matches) > 0, matches


def get_or_create_company(
    db: Session,
    company_name: str,
    company_website: Optional[str] = None,
    industry: Optional[str] = None,
    buyer_type: Optional[str] = None,
    country: str = "United States",
    state: Optional[str] = None,
    city: Optional[str] = None,
    is_demo: bool = False,
) -> Company:
    norm_name = normalize_company_name(company_name)
    norm_domain = normalize_domain(company_website)

    existing = None
    if norm_domain:
        existing = db.query(Company).filter(Company.domain == norm_domain).first()
    if not existing and norm_name:
        existing = db.query(Company).filter(Company.normalized_name == norm_name).first()

    if existing:
        if not existing.website and company_website:
            existing.website = company_website
        if not existing.industry and industry:
            existing.industry = industry
        if not existing.buyer_type and buyer_type:
            existing.buyer_type = buyer_type
        return existing

    company = Company(
        name=company_name.strip(),
        normalized_name=norm_name or company_name.strip().lower(),
        domain=norm_domain,
        website=company_website,
        industry=industry,
        buyer_type=buyer_type,
        country=country or "United States",
        state=state,
        city=city,
        is_demo=is_demo,
    )
    db.add(company)
    db.flush()
    return company

