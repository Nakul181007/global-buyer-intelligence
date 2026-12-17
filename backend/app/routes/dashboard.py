from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AIClassification, EmailHistory, Lead, SearchHistory, UploadedFile
from ..schemas import LeadOut

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/overview")
def get_dashboard_overview(db: Session = Depends(get_db)):
    leads = db.query(Lead).order_by(Lead.date_discovered.desc()).all()
    emails = db.query(EmailHistory).order_by(EmailHistory.sent_at.desc()).all()

    total_leads = len(leads)
    demo_leads = sum(1 for l in leads if l.is_demo)
    verified_emails = sum(1 for l in leads if l.email_validation_status == "Valid")
    classified_count = sum(1 for l in leads if l.ai_classification)
    potential_buyers = sum(
        1
        for l in leads
        if l.lead_score >= 70
        or l.outreach_status in {"Qualified", "Replied", "Interested", "Converted"}
    )

    emails_sent = len(emails)
    simulated_emails_count = sum(1 for e in emails if e.mode != "gmail_oauth")
    live_emails_count = sum(1 for e in emails if e.mode == "gmail_oauth")
    replies_received = sum(
        1 for e in emails if e.reply_status in {"Replied", "Interested", "Not Interested"}
    )
    simulated_replies_count = sum(
        1
        for e in emails
        if e.mode != "gmail_oauth" and e.reply_status in {"Replied", "Interested", "Not Interested"}
    )
    live_replies_count = sum(
        1
        for e in emails
        if e.mode == "gmail_oauth" and e.reply_status in {"Replied", "Interested", "Not Interested"}
    )
    converted_count = sum(1 for l in leads if l.outreach_status == "Converted")
    interested_count = sum(1 for l in leads if l.outreach_status in {"Interested", "Converted"})
    conversion_rate = round((interested_count / emails_sent) * 100, 1) if emails_sent > 0 else 0.0

    # Discovery over time (last 30 days grouped into chronological buckets)
    now = datetime.now(timezone.utc)
    day_counts = defaultdict(int)
    for lead in leads:
        dt = lead.date_discovered
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        key = dt.strftime("%b %d")
        day_counts[key] += 1

    discovery_series = []
    cumulative = 0
    for offset in range(29, -1, -1):
        d = now - timedelta(days=offset)
        label = d.strftime("%b %d")
        count = day_counts.get(label, 0)
        cumulative += count
        discovery_series.append(
            {
                "date": label,
                "discovered": count,
                "cumulative": cumulative,
            }
        )

    # Leads by country (and top US states if mostly United States)
    country_counter = Counter(l.country or "Unknown" for l in leads)
    leads_by_country = [
        {"name": k, "count": v} for k, v in country_counter.most_common(8)
    ]

    state_counter = Counter(f"{l.state}" for l in leads if l.state)
    leads_by_state = [
        {"name": k, "count": v} for k, v in state_counter.most_common(8)
    ]

    # Leads by industry
    industry_counter = Counter(l.industry or "Uncategorized" for l in leads)
    leads_by_industry = [
        {"name": k, "count": v} for k, v in industry_counter.most_common(7)
    ]

    # Email outreach performance by day (last 14 days)
    outreach_buckets = defaultdict(lambda: {"sent": 0, "replied": 0, "interested": 0})
    for em in emails:
        dt = em.sent_at
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        label = dt.strftime("%b %d")
        outreach_buckets[label]["sent"] += 1
        if em.reply_status in {"Replied", "Interested", "Not Interested"}:
            outreach_buckets[label]["replied"] += 1
        if em.reply_status == "Interested":
            outreach_buckets[label]["interested"] += 1

    outreach_performance = []
    for offset in range(13, -1, -1):
        d = now - timedelta(days=offset)
        label = d.strftime("%b %d")
        b = outreach_buckets[label]
        outreach_performance.append(
            {
                "date": label,
                "sent": b["sent"],
                "replied": b["replied"],
                "interested": b["interested"],
            }
        )

    # Lead quality distribution
    high_quality = sum(1 for l in leads if l.lead_score >= 80)
    medium_quality = sum(1 for l in leads if 50 <= l.lead_score < 80)
    low_quality = sum(1 for l in leads if l.lead_score < 50)
    quality_distribution = [
        {"tier": "High Fit (80-100)", "count": high_quality, "color": "#10b981"},
        {"tier": "Medium Fit (50-79)", "count": medium_quality, "color": "#3b82f6"},
        {"tier": "Low Fit (0-49)", "count": low_quality, "color": "#64748b"},
    ]

    # Recent buyer discoveries (top 5)
    recent_discoveries = [LeadOut.model_validate(l).model_dump() for l in leads[:5]]

    # Recent outreach activity (top 5)
    lead_lookup = {l.id: l for l in leads}
    recent_outreach = []
    for em in emails[:5]:
        ld = lead_lookup.get(em.lead_id)
        recent_outreach.append(
            {
                "id": em.id,
                "lead_id": em.lead_id,
                "company_name": ld.company_name if ld else em.recipient_email,
                "contact_name": ld.contact_name if ld else None,
                "recipient_email": em.recipient_email,
                "subject": em.subject,
                "delivery_status": em.delivery_status,
                "reply_status": em.reply_status,
                "mode": em.mode,
                "sent_at": em.sent_at,
            }
        )

    # Pending tasks derived dynamically from real DB state
    unvalidated_count = sum(1 for l in leads if l.email_validation_status == "Unknown")
    unclassified_count = sum(1 for l in leads if not l.ai_classification)
    qualified_uncontacted = sum(
        1
        for l in leads
        if l.outreach_status in {"Qualified", "Researched"}
        and l.email_validation_status == "Valid"
        and l.last_contacted is None
    )
    risky_emails = sum(1 for l in leads if l.email_validation_status == "Risky")

    pending_tasks = [
        {
            "id": "validate_unknown",
            "title": f"Validate {unvalidated_count} unverified lead email(s)",
            "description": "Run syntax and DNS MX validation before outreach.",
            "count": unvalidated_count,
            "priority": "high" if unvalidated_count > 0 else "low",
            "route": "/email-validation",
        },
        {
            "id": "classify_ai",
            "title": f"Run AI classification on {unclassified_count} unclassified lead(s)",
            "description": "Score product fit and generate buyer summaries.",
            "count": unclassified_count,
            "priority": "medium" if unclassified_count > 0 else "low",
            "route": "/ai-classification",
        },
        {
            "id": "outreach_ready",
            "title": f"Send outreach to {qualified_uncontacted} ready qualified buyer(s)",
            "description": "Valid emails with no prior outreach logged.",
            "count": qualified_uncontacted,
            "priority": "high" if qualified_uncontacted > 0 else "low",
            "route": "/outreach",
        },
        {
            "id": "review_risky",
            "title": f"Review {risky_emails} role-based / risky email address(es)",
            "description": "Consider finding direct decision-maker contacts via LinkedIn.",
            "count": risky_emails,
            "priority": "medium" if risky_emails > 0 else "low",
            "route": "/leads?validation=Risky",
        },
    ]

    # Unified Recent Activity feed derived strictly from actual DB records
    def _ensure_utc(dt: datetime) -> datetime:
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)

    activity_items = []
    for l in leads[:10]:
        activity_items.append(
            {
                "id": f"lead-{l.id}",
                "type": "lead_discovered",
                "title": f"Lead added: {l.company_name}",
                "detail": f"{l.city or l.country} • {l.buyer_type or 'Buyer'} • Source: {l.lead_source or 'Manual'}",
                "timestamp": _ensure_utc(l.created_at or l.date_discovered),
                "lead_id": l.id,
                "is_demo": l.is_demo,
                "is_simulated": False,
                "route": "/leads",
            }
        )

    for em in emails[:10]:
        ld = lead_lookup.get(em.lead_id)
        is_sim = em.mode != "gmail_oauth"
        activity_items.append(
            {
                "id": f"email-{em.id}",
                "type": "email_outreach",
                "title": (
                    f"{'Simulated' if is_sim else 'Gmail'} outreach to {ld.company_name if ld else em.recipient_email}"
                ),
                "detail": f"Status: {em.delivery_status} • Reply: {em.reply_status} • {em.subject}",
                "timestamp": _ensure_utc(em.sent_at),
                "lead_id": em.lead_id,
                "is_demo": bool(ld.is_demo) if ld else is_sim,
                "is_simulated": is_sim,
                "route": "/outreach?tab=history",
            }
        )

    ai_runs = db.query(AIClassification).order_by(AIClassification.created_at.desc()).limit(8).all()
    for run in ai_runs:
        ld = lead_lookup.get(run.lead_id)
        activity_items.append(
            {
                "id": f"ai-{run.id}",
                "type": "ai_classified",
                "title": f"AI classified: {ld.company_name if ld else f'Lead #{run.lead_id}'}",
                "detail": f"Score {run.relevance_score}/100 • {run.buyer_category} ({run.provider_mode})",
                "timestamp": _ensure_utc(run.created_at),
                "lead_id": run.lead_id,
                "is_demo": bool(ld.is_demo) if ld else False,
                "is_simulated": False,
                "route": "/ai-classification",
            }
        )

    searches = db.query(SearchHistory).order_by(SearchHistory.created_at.desc()).limit(6).all()
    for s in searches:
        activity_items.append(
            {
                "id": f"search-{s.id}",
                "type": "buyer_search",
                "title": f"Discovery query: {s.product_keyword}",
                "detail": f"{s.target_country}{f' • {s.buyer_type}' if s.buyer_type else ''} • {s.results_count} directory match(es)",
                "timestamp": _ensure_utc(s.created_at),
                "lead_id": None,
                "is_demo": False,
                "is_simulated": False,
                "route": "/discovery",
            }
        )

    uploads = db.query(UploadedFile).order_by(UploadedFile.created_at.desc()).limit(4).all()
    for u in uploads:
        activity_items.append(
            {
                "id": f"file-{u.id}",
                "type": "pdf_uploaded",
                "title": f"Uploaded PDF: {u.original_filename}",
                "detail": f"Outreach presentation attachment ({round(u.size_bytes / 1024, 1)} KB)",
                "timestamp": _ensure_utc(u.created_at),
                "lead_id": None,
                "is_demo": False,
                "is_simulated": False,
                "route": "/outreach",
            }
        )

    activity_items.sort(key=lambda x: x["timestamp"], reverse=True)
    recent_activity = activity_items[:12]

    return {
        "kpis": {
            "total_leads": total_leads,
            "demo_leads": demo_leads,
            "live_leads": total_leads - demo_leads,
            "verified_emails": verified_emails,
            "classified_count": classified_count,
            "potential_buyers": potential_buyers,
            "emails_sent": emails_sent,
            "simulated_emails_count": simulated_emails_count,
            "live_emails_count": live_emails_count,
            "replies_received": replies_received,
            "simulated_replies_count": simulated_replies_count,
            "live_replies_count": live_replies_count,
            "converted_count": converted_count,
            "conversion_rate": conversion_rate,
        },
        "charts": {
            "discovery_over_time": discovery_series,
            "leads_by_country": leads_by_country,
            "leads_by_state": leads_by_state,
            "leads_by_industry": leads_by_industry,
            "outreach_performance": outreach_performance,
            "quality_distribution": quality_distribution,
        },
        "recent_discoveries": recent_discoveries,
        "recent_outreach": recent_outreach,
        "recent_activity": recent_activity,
        "pending_tasks": pending_tasks,
    }

