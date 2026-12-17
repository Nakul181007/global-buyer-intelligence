import math
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AIClassification, EmailHistory, Lead
from ..schemas import (
    AIClassificationOut,
    BulkLeadActionRequest,
    DuplicateCheckRequest,
    DuplicateCheckResponse,
    EmailHistoryOut,
    LeadCreate,
    LeadListResponse,
    LeadOut,
    LeadUpdate,
)
from ..services.ai_service import classify_prospect
from ..services.duplicate_service import (
    find_duplicate_leads,
    get_or_create_company,
    normalize_company_name,
    normalize_domain,
    normalize_email,
)
from ..services.validation_service import validate_single_email

router = APIRouter(prefix="/api/leads", tags=["Leads CRM"])


@router.get("/filters/meta")
def get_lead_filter_metadata(db: Session = Depends(get_db)):
    countries = sorted({r[0] for r in db.query(Lead.country).distinct().all() if r[0]})
    industries = sorted({r[0] for r in db.query(Lead.industry).distinct().all() if r[0]})
    buyer_types = sorted({r[0] for r in db.query(Lead.buyer_type).distinct().all() if r[0]})
    return {
        "countries": countries,
        "industries": industries,
        "buyer_types": buyer_types,
    }


@router.get("", response_model=LeadListResponse)
def list_leads(
    search: Optional[str] = None,
    status: Optional[str] = None,
    validation_status: Optional[str] = None,
    buyer_type: Optional[str] = None,
    country: Optional[str] = None,
    demo_filter: Optional[str] = Query(default="all", pattern="^(all|demo|live)$"),
    sort_by: str = "date_discovered",
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=200),
    db: Session = Depends(get_db),
):
    q = db.query(Lead)

    if search and search.strip():
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Lead.company_name.ilike(term),
                Lead.contact_name.ilike(term),
                Lead.email.ilike(term),
                Lead.city.ilike(term),
                Lead.state.ilike(term),
                Lead.industry.ilike(term),
                Lead.product_interest.ilike(term),
                Lead.notes.ilike(term),
            )
        )

    if status and status != "All":
        q = q.filter(Lead.outreach_status == status)
    if validation_status and validation_status != "All":
        q = q.filter(Lead.email_validation_status == validation_status)
    if buyer_type and buyer_type != "All":
        q = q.filter(Lead.buyer_type == buyer_type)
    if country and country != "All":
        q = q.filter(Lead.country == country)
    if demo_filter == "demo":
        q = q.filter(Lead.is_demo.is_(True))
    elif demo_filter == "live":
        q = q.filter(Lead.is_demo.is_(False))

    sort_columns = {
        "company_name": Lead.company_name,
        "contact_name": Lead.contact_name,
        "lead_score": Lead.lead_score,
        "outreach_status": Lead.outreach_status,
        "email_validation_status": Lead.email_validation_status,
        "date_discovered": Lead.date_discovered,
        "last_contacted": Lead.last_contacted,
        "city": Lead.city,
        "buyer_type": Lead.buyer_type,
    }
    sort_col = sort_columns.get(sort_by, Lead.date_discovered)
    q = q.order_by(asc(sort_col) if sort_dir == "asc" else desc(sort_col))

    total = q.count()
    total_pages = max(1, math.ceil(total / page_size))
    items = q.offset((page - 1) * page_size).limit(page_size).all()

    return LeadListResponse(
        items=[LeadOut.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.post("/check-duplicate", response_model=DuplicateCheckResponse)
def check_duplicate(payload: DuplicateCheckRequest, db: Session = Depends(get_db)):
    has_dup, matches = find_duplicate_leads(
        db=db,
        email=payload.email,
        company_name=payload.company_name,
        company_website=payload.company_website,
        city=payload.city,
        exclude_lead_id=payload.exclude_lead_id,
    )
    return DuplicateCheckResponse(has_duplicate=has_dup, matches=matches)


@router.post("", response_model=LeadOut, status_code=201)
def create_lead(payload: LeadCreate, db: Session = Depends(get_db)):
    has_dup, matches = find_duplicate_leads(
        db=db,
        email=payload.email,
        company_name=payload.company_name,
        company_website=payload.company_website,
        city=payload.city,
    )

    if has_dup:
        exact_email_dup = any("email" in m.match_reason.lower() for m in matches)
        if exact_email_dup:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": f"Duplicate lead prevented: email '{payload.email}' already exists in the CRM.",
                    "matches": [m.model_dump() for m in matches],
                },
            )
        if not payload.allow_duplicate_company:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": f"Potential duplicate company/domain detected for '{payload.company_name}'. Confirm if adding another contact at this company.",
                    "matches": [m.model_dump() for m in matches],
                },
            )

    company = get_or_create_company(
        db=db,
        company_name=payload.company_name,
        company_website=payload.company_website,
        industry=payload.industry,
        buyer_type=payload.buyer_type,
        country=payload.country,
        state=payload.state,
        city=payload.city,
        is_demo=payload.is_demo,
    )

    val_status = "Unknown"
    val_detail = "Not yet validated."
    val_time = None
    if payload.email and payload.email.strip():
        res = validate_single_email(db, payload.email, check_mx=True)
        val_status = res.status
        val_detail = res.detail
        val_time = datetime.now(timezone.utc)

    lead = Lead(
        company_id=company.id,
        contact_name=payload.contact_name,
        job_title=payload.job_title,
        company_name=payload.company_name.strip(),
        normalized_company=normalize_company_name(payload.company_name),
        company_website=payload.company_website,
        normalized_domain=normalize_domain(payload.company_website),
        email=payload.email.strip() if payload.email else None,
        normalized_email=normalize_email(payload.email),
        phone=payload.phone,
        country=payload.country,
        state=payload.state,
        city=payload.city,
        industry=payload.industry,
        buyer_type=payload.buyer_type,
        product_interest=payload.product_interest,
        lead_source=payload.lead_source or "Manual Entry",
        email_validation_status=val_status,
        email_validation_detail=val_detail,
        email_validated_at=val_time,
        outreach_status=payload.outreach_status,
        lead_score=payload.lead_score,
        notes=payload.notes,
        is_demo=payload.is_demo,
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)
    return LeadOut.model_validate(lead)


@router.get("/{lead_id}")
def get_lead_detail(lead_id: int, db: Session = Depends(get_db)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    emails = (
        db.query(EmailHistory)
        .filter(EmailHistory.lead_id == lead_id)
        .order_by(EmailHistory.sent_at.desc())
        .all()
    )
    classifications = (
        db.query(AIClassification)
        .filter(AIClassification.lead_id == lead_id)
        .order_by(AIClassification.created_at.desc())
        .all()
    )
    return {
        "lead": LeadOut.model_validate(lead),
        "email_history": [
            EmailHistoryOut(
                **{
                    c.name: getattr(e, c.name)
                    for c in EmailHistory.__table__.columns
                },
                company_name=lead.company_name,
                contact_name=lead.contact_name,
            )
            for e in emails
        ],
        "ai_history": [
            AIClassificationOut.model_validate(c) for c in classifications
        ],
    }


@router.patch("/{lead_id}", response_model=LeadOut)
def update_lead(lead_id: int, payload: LeadUpdate, db: Session = Depends(get_db)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    update_data = payload.model_dump(exclude_unset=True)

    if "email" in update_data:
        new_norm_email = normalize_email(update_data["email"])
        if new_norm_email and new_norm_email != lead.normalized_email:
            existing = (
                db.query(Lead)
                .filter(Lead.normalized_email == new_norm_email, Lead.id != lead_id)
                .first()
            )
            if existing:
                raise HTTPException(
                    status_code=409,
                    detail=f"Another lead ({existing.company_name}) already uses email '{update_data['email']}'.",
                )
            res = validate_single_email(db, update_data["email"], check_mx=True)
            lead.email_validation_status = res.status
            lead.email_validation_detail = res.detail
            lead.email_validated_at = datetime.now(timezone.utc)
        lead.normalized_email = new_norm_email

    for field, value in update_data.items():
        setattr(lead, field, value)

    if "company_name" in update_data and update_data["company_name"]:
        lead.normalized_company = normalize_company_name(update_data["company_name"])
    if "company_website" in update_data:
        lead.normalized_domain = normalize_domain(update_data["company_website"])

    db.commit()
    db.refresh(lead)
    return LeadOut.model_validate(lead)


@router.delete("/{lead_id}")
def delete_lead(lead_id: int, db: Session = Depends(get_db)):
    lead = db.query(Lead).filter(Lead.id == lead_id).first()
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    db.delete(lead)
    db.commit()
    return {"deleted": True, "id": lead_id}


@router.post("/bulk-action")
async def bulk_lead_action(payload: BulkLeadActionRequest, db: Session = Depends(get_db)):
    leads = db.query(Lead).filter(Lead.id.in_(payload.lead_ids)).all()
    if not leads:
        raise HTTPException(status_code=404, detail="No matching leads found")

    if payload.action == "delete":
        count = len(leads)
        for lead in leads:
            db.delete(lead)
        db.commit()
        return {"action": "delete", "affected": count}

    if payload.action == "update_status":
        if not payload.outreach_status:
            raise HTTPException(status_code=400, detail="outreach_status is required")
        for lead in leads:
            lead.outreach_status = payload.outreach_status
        db.commit()
        return {"action": "update_status", "affected": len(leads), "status": payload.outreach_status}

    if payload.action == "validate_emails":
        now = datetime.now(timezone.utc)
        summary = {"Valid": 0, "Invalid": 0, "Risky": 0, "Unknown": 0}
        for lead in leads:
            if not lead.email:
                lead.email_validation_status = "Unknown"
                lead.email_validation_detail = "No email address on record."
            else:
                res = validate_single_email(db, lead.email, check_mx=True)
                lead.email_validation_status = res.status
                lead.email_validation_detail = res.detail
                lead.email_validated_at = now
            summary[lead.email_validation_status] = summary.get(lead.email_validation_status, 0) + 1
        db.commit()
        return {"action": "validate_emails", "affected": len(leads), "summary": summary}

    if payload.action == "classify_ai":
        classified = 0
        for lead in leads:
            result = await classify_prospect(
                company_name=lead.company_name,
                export_product=payload.export_product or "Singing Bowls & Wellness Decor",
                target_market=lead.country or "United States",
                contact_name=lead.contact_name,
                job_title=lead.job_title,
                website=lead.company_website,
                industry=lead.industry,
                buyer_type=lead.buyer_type,
                notes=lead.notes,
            )
            lead.ai_classification = (
                f"{'High-Fit ' if result['relevance_score'] >= 75 else ''}{result['buyer_category']}"
            )
            lead.ai_is_business = result["is_business"]
            lead.ai_buyer_category = result["buyer_category"]
            lead.ai_relevant = result["is_relevant"]
            lead.ai_summary = result["qualification_summary"]
            lead.ai_why_relevant = result["why_relevant"]
            lead.ai_next_action = result["recommended_next_action"]
            lead.lead_score = result["relevance_score"]
            db.add(
                AIClassification(
                    lead_id=lead.id,
                    provider_mode=result["provider_mode"],
                    model_name=result["model_name"],
                    is_business=result["is_business"],
                    is_relevant=result["is_relevant"],
                    buyer_category=result["buyer_category"],
                    relevance_score=result["relevance_score"],
                    qualification_summary=result["qualification_summary"],
                    why_relevant=result["why_relevant"],
                    recommended_next_action=result["recommended_next_action"],
                    raw_context=f"Bulk classification for {payload.export_product}",
                )
            )
            classified += 1
        db.commit()
        return {"action": "classify_ai", "affected": classified}

