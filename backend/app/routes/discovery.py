from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..integrations.sources import build_manual_research_links, get_source_connectors_status
from ..models import Lead, SearchHistory
from ..schemas import (
    DiscoveryMatchOut,
    DiscoverySearchRequest,
    DiscoverySearchResponse,
    LeadOut,
    SearchHistoryOut,
)

router = APIRouter(prefix="/api/discovery", tags=["Buyer Discovery"])


def _score_lead_match(lead: Lead, req: DiscoverySearchRequest) -> tuple[int, List[str]]:
    score = 0
    reasons: List[str] = []
    kw_tokens = [t.strip().lower() for t in req.product_keyword.split() if len(t.strip()) > 2]
    lead_text = " ".join(
        filter(
            None,
            [
                lead.company_name,
                lead.industry,
                lead.product_interest,
                lead.buyer_type,
                lead.notes,
                lead.ai_summary,
            ],
        )
    ).lower()

    matched_tokens = [t for t in kw_tokens if t in lead_text]
    if matched_tokens:
        score += min(40, len(matched_tokens) * 15)
        reasons.append(f"Keyword match: {', '.join(matched_tokens)}")

    if req.target_country and lead.country.lower() == req.target_country.strip().lower():
        score += 15
        reasons.append(f"Country: {lead.country}")

    if req.state_region and lead.state and req.state_region.strip().lower() in lead.state.lower():
        score += 15
        reasons.append(f"State: {lead.state}")

    if req.city and lead.city and req.city.strip().lower() in lead.city.lower():
        score += 15
        reasons.append(f"City: {lead.city}")

    if req.buyer_type and lead.buyer_type and req.buyer_type.strip().lower() == lead.buyer_type.strip().lower():
        score += 20
        reasons.append(f"Buyer type: {lead.buyer_type}")

    if req.industry and lead.industry and req.industry.strip().lower() in lead.industry.lower():
        score += 15
        reasons.append(f"Industry: {lead.industry}")

    if req.contact_role and lead.job_title and req.contact_role.strip().lower() in lead.job_title.lower():
        score += 10
        reasons.append(f"Role: {lead.job_title}")

    return min(100, score), reasons


@router.get("/connectors")
def list_connectors():
    return get_source_connectors_status()


@router.post("/search", response_model=DiscoverySearchResponse)
def run_buyer_discovery(payload: DiscoverySearchRequest, db: Session = Depends(get_db)):
    links = build_manual_research_links(
        product_keyword=payload.product_keyword,
        target_country=payload.target_country,
        state_region=payload.state_region,
        city=payload.city,
        buyer_type=payload.buyer_type,
        industry=payload.industry,
        contact_role=payload.contact_role,
    )

    all_leads = db.query(Lead).all()
    matches: List[DiscoveryMatchOut] = []
    for lead in all_leads:
        score, reasons = _score_lead_match(lead, payload)
        if score >= 25:
            matches.append(
                DiscoveryMatchOut(
                    lead=LeadOut.model_validate(lead),
                    match_score=score,
                    match_reasons=reasons,
                )
            )

    matches.sort(key=lambda m: (m.match_score, m.lead.lead_score), reverse=True)
    top_matches = matches[:20]

    search_id = None
    if payload.log_history or payload.save_search:
        history = SearchHistory(
            query_name=payload.query_name
            or f"{payload.product_keyword} ({payload.city or payload.state_region or payload.target_country})",
            product_keyword=payload.product_keyword,
            target_country=payload.target_country,
            state_region=payload.state_region,
            city=payload.city,
            buyer_type=payload.buyer_type,
            industry=payload.industry,
            company_size=payload.company_size,
            contact_role=payload.contact_role,
            is_saved=payload.save_search,
            results_count=len(top_matches),
            source_mode="manual_research_and_directory",
        )
        db.add(history)
        db.commit()
        db.refresh(history)
        search_id = history.id

    return DiscoverySearchResponse(
        search_id=search_id,
        research_links=links,
        directory_matches=top_matches,
        connectors=get_source_connectors_status(),
        notice=(
            "External platforms (Google, LinkedIn, Google Maps, Import directories) are queried via structured research links "
            "that open in your browser. Directory matches below reflect existing CRM records and clearly labeled DEMO DATA."
        ),
    )


@router.get("/history", response_model=List[SearchHistoryOut])
def get_search_history(saved_only: bool = False, db: Session = Depends(get_db)):
    q = db.query(SearchHistory)
    if saved_only:
        q = q.filter(SearchHistory.is_saved.is_(True))
    return q.order_by(SearchHistory.created_at.desc()).limit(50).all()


@router.patch("/history/{search_id}/toggle-save", response_model=SearchHistoryOut)
def toggle_save_search(search_id: int, db: Session = Depends(get_db)):
    record = db.query(SearchHistory).filter(SearchHistory.id == search_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Search history record not found")
    record.is_saved = not record.is_saved
    db.commit()
    db.refresh(record)
    return record


@router.delete("/history/{search_id}")
def delete_search_history(search_id: int, db: Session = Depends(get_db)):
    record = db.query(SearchHistory).filter(SearchHistory.id == search_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Search history record not found")
    db.delete(record)
    db.commit()
    return {"deleted": True, "id": search_id}

