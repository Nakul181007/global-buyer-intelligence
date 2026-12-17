import csv
import io
from collections import Counter
from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import EmailHistory, Lead
from .data_io import sanitize_csv_cell

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])


@router.get("/summary")
def get_reports_summary(
    country: Optional[str] = None,
    buyer_type: Optional[str] = None,
    demo_filter: str = Query(default="all", pattern="^(all|demo|live)$"),
    db: Session = Depends(get_db),
):
    q = db.query(Lead)
    if country and country != "All":
        q = q.filter(Lead.country == country)
    if buyer_type and buyer_type != "All":
        q = q.filter(Lead.buyer_type == buyer_type)
    if demo_filter == "demo":
        q = q.filter(Lead.is_demo.is_(True))
    elif demo_filter == "live":
        q = q.filter(Lead.is_demo.is_(False))

    leads = q.all()
    lead_ids = {l.id for l in leads}

    emails = (
        db.query(EmailHistory)
        .filter(EmailHistory.lead_id.in_(lead_ids))
        .all()
        if lead_ids
        else []
    )

    total_leads = len(leads)
    valid_emails = sum(1 for l in leads if l.email_validation_status == "Valid")
    valid_email_pct = round((valid_emails / total_leads) * 100, 1) if total_leads > 0 else 0.0

    outreach_sent = len(emails)
    simulated_emails_count = sum(1 for e in emails if e.mode != "gmail_oauth")
    replied = sum(1 for e in emails if e.reply_status in {"Replied", "Interested", "Not Interested"})
    simulated_replies_count = sum(
        1 for e in emails if e.mode != "gmail_oauth" and e.reply_status in {"Replied", "Interested", "Not Interested"}
    )
    response_rate = round((replied / outreach_sent) * 100, 1) if outreach_sent > 0 else 0.0
    interested_prospects = sum(1 for l in leads if l.outreach_status in {"Interested", "Converted"})
    qualified_leads = sum(1 for l in leads if l.outreach_status in {"Qualified", "Replied", "Interested", "Converted"} or l.lead_score >= 75)

    by_country = [
        {"name": k, "count": v}
        for k, v in Counter(l.country or "Unknown" for l in leads).most_common(10)
    ]
    by_state = [
        {"name": k, "count": v}
        for k, v in Counter(l.state or "Unspecified" for l in leads).most_common(10)
    ]
    by_buyer_category = [
        {"name": k, "count": v}
        for k, v in Counter(l.buyer_type or "Other" for l in leads).most_common(10)
    ]
    by_status = [
        {"name": k, "count": v}
        for k, v in Counter(l.outreach_status for l in leads).most_common()
    ]
    by_validation = [
        {"name": k, "count": v}
        for k, v in Counter(l.email_validation_status for l in leads).most_common()
    ]

    return {
        "metrics": {
            "total_leads_discovered": total_leads,
            "demo_leads": sum(1 for l in leads if l.is_demo),
            "valid_emails": valid_emails,
            "valid_email_percentage": valid_email_pct,
            "outreach_sent": outreach_sent,
            "simulated_emails_count": simulated_emails_count,
            "replies_received": replied,
            "simulated_replies_count": simulated_replies_count,
            "response_rate": response_rate,
            "interested_prospects": interested_prospects,
            "qualified_leads": qualified_leads,
        },
        "breakdowns": {
            "by_country": by_country,
            "by_state": by_state,
            "by_buyer_category": by_buyer_category,
            "by_status": by_status,
            "by_validation": by_validation,
        },
    }


@router.get("/export-outreach-csv")
def export_outreach_report(db: Session = Depends(get_db)):
    rows = (
        db.query(EmailHistory, Lead)
        .join(Lead, EmailHistory.lead_id == Lead.id)
        .order_by(EmailHistory.sent_at.desc())
        .all()
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Outreach ID",
        "Company Name",
        "Contact Name",
        "Recipient Email",
        "Buyer Type",
        "City",
        "State",
        "Subject",
        "Attachment",
        "Mode",
        "Delivery Status",
        "Reply Status",
        "Sent At",
    ])
    for em, lead in rows:
        row_values = [
            em.id,
            lead.company_name,
            lead.contact_name or "",
            em.recipient_email,
            lead.buyer_type or "",
            lead.city or "",
            lead.state or "",
            em.subject,
            em.attachment_filename or "",
            em.mode,
            em.delivery_status,
            em.reply_status,
            em.sent_at.isoformat() if em.sent_at else "",
        ]
        writer.writerow([sanitize_csv_cell(v) for v in row_values])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="outreach_performance_report.csv"'},
    )

