from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..models import AIClassification, Lead
from ..schemas import AIBulkClassifyRequest, AIClassificationOut, AIClassifyRequest
from ..services.ai_service import classify_prospect

router = APIRouter(prefix="/api/ai", tags=["AI Classification"])


@router.get("/status")
def get_ai_status():
    settings = get_settings()
    return {
        "gemini_configured": settings.is_gemini_configured,
        "provider_mode": "gemini" if settings.is_gemini_configured else "rule_based_fallback",
        "model_name": settings.gemini_model if settings.is_gemini_configured else "deterministic-export-scorer-v1",
        "notice": (
            "Google Gemini API active for live prospect classification."
            if settings.is_gemini_configured
            else "GEMINI_API_KEY not configured. Running transparent deterministic rule-based fallback classifier."
        ),
    }


@router.post("/classify", response_model=AIClassificationOut)
async def classify_single(payload: AIClassifyRequest, db: Session = Depends(get_db)):
    lead = None
    if payload.lead_id is not None:
        lead = db.query(Lead).filter(Lead.id == payload.lead_id).first()
        if not lead:
            raise HTTPException(status_code=404, detail="Lead not found")

    company_name = payload.company_name or (lead.company_name if lead else None)
    if not company_name:
        raise HTTPException(status_code=400, detail="Either lead_id or company_name is required")

    result = await classify_prospect(
        company_name=company_name,
        export_product=payload.export_product,
        target_market=payload.target_market,
        contact_name=payload.contact_name or (lead.contact_name if lead else None),
        job_title=payload.job_title or (lead.job_title if lead else None),
        website=payload.website or (lead.company_website if lead else None),
        industry=payload.industry or (lead.industry if lead else None),
        buyer_type=payload.buyer_type or (lead.buyer_type if lead else None),
        notes=payload.notes or (lead.notes if lead else None),
    )

    record_id = None
    created_at = None
    if lead and payload.save_to_lead:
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
        if lead.outreach_status == "New" and result["is_relevant"] and result["relevance_score"] >= 75:
            lead.outreach_status = "Qualified"

        record = AIClassification(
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
            raw_context=f"Product: {payload.export_product} | Market: {payload.target_market}",
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        record_id = record.id
        created_at = record.created_at

    return AIClassificationOut(
        id=record_id,
        lead_id=lead.id if lead else None,
        company_name=company_name,
        created_at=created_at,
        **result,
    )


@router.post("/classify-bulk", response_model=List[AIClassificationOut])
async def classify_bulk(payload: AIBulkClassifyRequest, db: Session = Depends(get_db)):
    leads = db.query(Lead).filter(Lead.id.in_(payload.lead_ids)).all()
    if not leads:
        raise HTTPException(status_code=404, detail="No leads found")

    outputs: List[AIClassificationOut] = []
    for lead in leads:
        result = await classify_prospect(
            company_name=lead.company_name,
            export_product=payload.export_product,
            target_market=payload.target_market or lead.country or "United States",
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

        record = AIClassification(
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
            raw_context=f"Bulk classification | {payload.export_product}",
        )
        db.add(record)
        db.flush()
        outputs.append(
            AIClassificationOut(
                id=record.id,
                lead_id=lead.id,
                company_name=lead.company_name,
                created_at=record.created_at,
                **result,
            )
        )

    db.commit()
    return outputs


@router.get("/history", response_model=List[AIClassificationOut])
def get_classification_history(db: Session = Depends(get_db)):
    rows = (
        db.query(AIClassification, Lead.company_name)
        .join(Lead, AIClassification.lead_id == Lead.id)
        .order_by(AIClassification.created_at.desc())
        .limit(100)
        .all()
    )
    results = []
    for rec, company_name in rows:
        out = AIClassificationOut.model_validate(rec)
        out.company_name = company_name
        results.append(out)
    return results

