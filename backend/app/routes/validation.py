from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Lead
from ..schemas import EmailValidationRequest, EmailValidationResultOut, ValidateLeadsRequest
from ..services.validation_service import validate_single_email

router = APIRouter(prefix="/api/validation", tags=["Email Validation"])


@router.post("/check", response_model=List[EmailValidationResultOut])
def check_emails(payload: EmailValidationRequest, db: Session = Depends(get_db)):
    results = []
    for email in payload.emails[:100]:
        if not email.strip():
            continue
        results.append(validate_single_email(db, email, check_mx=payload.check_mx))
    return results


@router.post("/leads")
def validate_crm_leads(
    payload: ValidateLeadsRequest = Body(default_factory=ValidateLeadsRequest),
    db: Session = Depends(get_db),
):
    q = db.query(Lead)
    if payload.lead_ids:
        q = q.filter(Lead.id.in_(payload.lead_ids))
    elif payload.only_unknown:
        q = q.filter(Lead.email_validation_status == "Unknown")

    leads = q.all()
    now = datetime.now(timezone.utc)
    counts = {"Valid": 0, "Invalid": 0, "Risky": 0, "Unknown": 0}
    updated = []

    for lead in leads:
        if not lead.email or not lead.email.strip():
            lead.email_validation_status = "Unknown"
            lead.email_validation_detail = "No email address provided."
            lead.email_validated_at = now
        else:
            res = validate_single_email(db, lead.email, check_mx=payload.check_mx)
            lead.email_validation_status = res.status
            lead.email_validation_detail = res.detail
            lead.email_validated_at = now
        counts[lead.email_validation_status] = counts.get(lead.email_validation_status, 0) + 1
        updated.append(
            {
                "id": lead.id,
                "company_name": lead.company_name,
                "email": lead.email,
                "status": lead.email_validation_status,
                "detail": lead.email_validation_detail,
            }
        )

    db.commit()
    return {
        "processed": len(updated),
        "summary": counts,
        "results": updated,
    }

