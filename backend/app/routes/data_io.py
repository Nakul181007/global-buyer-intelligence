import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Lead
from ..schemas import CSVImportCommitRequest
from ..services.duplicate_service import (
    find_duplicate_leads,
    get_or_create_company,
    normalize_company_name,
    normalize_domain,
    normalize_email,
)
from ..services.validation_service import validate_single_email

router = APIRouter(prefix="/api/data", tags=["Import & Export"])

TARGET_LEAD_FIELDS = [
    "company_name",
    "contact_name",
    "job_title",
    "email",
    "phone",
    "company_website",
    "country",
    "state",
    "city",
    "industry",
    "buyer_type",
    "product_interest",
    "lead_source",
    "outreach_status",
    "notes",
]

HEADER_SYNONYMS = {
    "company_name": ["company", "company name", "business", "business name", "organization", "account"],
    "contact_name": ["contact", "contact name", "name", "full name", "person", "buyer name"],
    "job_title": ["title", "job title", "role", "position"],
    "email": ["email", "email address", "e-mail", "work email"],
    "phone": ["phone", "phone number", "telephone", "tel"],
    "company_website": ["website", "company website", "url", "domain", "web"],
    "country": ["country", "market", "nation"],
    "state": ["state", "region", "province"],
    "city": ["city", "town"],
    "industry": ["industry", "sector", "category"],
    "buyer_type": ["buyer type", "type", "segment", "channel"],
    "product_interest": ["product", "product interest", "products"],
    "lead_source": ["source", "lead source"],
    "outreach_status": ["status", "outreach status", "stage"],
    "notes": ["notes", "comments", "description"],
}


def _auto_map_headers(headers: List[str]) -> Dict[str, str]:
    mapping: Dict[str, str] = {}
    for h in headers:
        norm = h.strip().lower().replace("_", " ")
        matched = ""
        for target_field, synonyms in HEADER_SYNONYMS.items():
            if norm == target_field.replace("_", " ") or norm in synonyms:
                matched = target_field
                break
        mapping[h] = matched
    return mapping


@router.post("/import/preview")
async def preview_csv_import(file: UploadFile = File(...), db: Session = Depends(get_db)):
    filename = file.filename or "import.csv"
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    raw_bytes = await file.read()
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw_bytes.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV file appears empty or missing column headers.")

    headers = [h.strip() for h in reader.fieldnames if h is not None]
    rows: List[Dict[str, Any]] = []
    for idx, row in enumerate(reader, start=1):
        if idx > 500:
            break
        cleaned = {k.strip(): (v.strip() if isinstance(v, str) else v) for k, v in row.items() if k is not None}
        if any(cleaned.values()):
            rows.append(cleaned)

    suggested_mapping = _auto_map_headers(headers)

    # Preview duplicate / validation status using suggested mapping
    reverse_map = {target: src for src, target in suggested_mapping.items() if target}
    preview_flags = []
    for idx, row in enumerate(rows[:100], start=1):
        email_val = row.get(reverse_map.get("email", ""), "")
        comp_val = row.get(reverse_map.get("company_name", ""), "")
        web_val = row.get(reverse_map.get("company_website", ""), "")
        city_val = row.get(reverse_map.get("city", ""), "")
        has_dup, matches = find_duplicate_leads(
            db, email=email_val, company_name=comp_val, company_website=web_val, city=city_val
        )
        preview_flags.append(
            {
                "row": idx,
                "is_duplicate": has_dup,
                "duplicate_reason": matches[0].match_reason if matches else None,
                "missing_company": not bool(comp_val),
            }
        )

    return {
        "filename": filename,
        "total_rows": len(rows),
        "headers": headers,
        "target_fields": TARGET_LEAD_FIELDS,
        "suggested_mapping": suggested_mapping,
        "rows": rows,
        "preview_flags": preview_flags,
    }


@router.post("/import/commit")
def commit_csv_import(payload: CSVImportCommitRequest, db: Session = Depends(get_db)):
    reverse_map: Dict[str, str] = {}
    for csv_col, lead_field in payload.mapping.items():
        if lead_field and lead_field in TARGET_LEAD_FIELDS:
            reverse_map[lead_field] = csv_col

    if "company_name" not in reverse_map:
        raise HTTPException(status_code=400, detail="You must map at least one CSV column to 'company_name'.")

    imported = 0
    updated = 0
    skipped_duplicates = 0
    errors: List[Dict[str, Any]] = []
    seen_emails_in_batch = set()
    now = datetime.now(timezone.utc)

    for idx, row in enumerate(payload.rows, start=1):
        def get_val(field: str) -> str:
            col = reverse_map.get(field)
            return str(row.get(col, "") or "").strip() if col else ""

        company_name = get_val("company_name")
        if not company_name:
            errors.append({"row": idx, "reason": "Missing company_name"})
            continue

        email = get_val("email")
        norm_email = normalize_email(email)
        website = get_val("company_website")
        city = get_val("city")

        if norm_email and norm_email in seen_emails_in_batch:
            skipped_duplicates += 1
            continue

        has_dup, matches = find_duplicate_leads(
            db=db,
            email=email or None,
            company_name=company_name,
            company_website=website or None,
            city=city or None,
        )

        if has_dup:
            if payload.duplicate_policy == "skip":
                skipped_duplicates += 1
                continue
            else:
                existing_lead = db.query(Lead).filter(Lead.id == matches[0].id).first()
                if existing_lead:
                    for field in ["contact_name", "job_title", "phone", "company_website", "state", "city", "industry", "buyer_type", "product_interest", "notes"]:
                        val = get_val(field)
                        if val and not getattr(existing_lead, field):
                            setattr(existing_lead, field, val)
                    updated += 1
                    if norm_email:
                        seen_emails_in_batch.add(norm_email)
                    continue

        val_status = "Unknown"
        val_detail = "Not validated"
        if email:
            res = validate_single_email(db, email, check_mx=False)
            val_status = res.status
            val_detail = res.detail

        country = get_val("country") or payload.default_country
        industry = get_val("industry") or None
        buyer_type = get_val("buyer_type") or None
        state = get_val("state") or None

        company = get_or_create_company(
            db=db,
            company_name=company_name,
            company_website=website or None,
            industry=industry,
            buyer_type=buyer_type,
            country=country,
            state=state,
            city=city or None,
            is_demo=False,
        )

        lead = Lead(
            company_id=company.id,
            contact_name=get_val("contact_name") or None,
            job_title=get_val("job_title") or None,
            company_name=company_name,
            normalized_company=normalize_company_name(company_name),
            company_website=website or None,
            normalized_domain=normalize_domain(website),
            email=email or None,
            normalized_email=norm_email,
            phone=get_val("phone") or None,
            country=country,
            state=state,
            city=city or None,
            industry=industry,
            buyer_type=buyer_type,
            product_interest=get_val("product_interest") or None,
            lead_source=get_val("lead_source") or payload.default_source,
            email_validation_status=val_status,
            email_validation_detail=val_detail,
            email_validated_at=now if email else None,
            outreach_status=get_val("outreach_status") or "New",
            lead_score=60,
            notes=get_val("notes") or None,
            is_demo=False,
        )
        db.add(lead)
        if norm_email:
            seen_emails_in_batch.add(norm_email)
        imported += 1

    db.commit()
    return {
        "imported": imported,
        "updated": updated,
        "skipped_duplicates": skipped_duplicates,
        "errors_count": len(errors),
        "errors": errors[:25],
    }


def sanitize_csv_cell(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    stripped = value.lstrip()
    if stripped.startswith(("=", "@", "\t", "\r")):
        return f"'{value}"
    # Escape leading +/- only when not a standard phone number (e.g. +1 (512)...)
    if stripped.startswith(("+", "-")) and not any(ch.isdigit() for ch in stripped[1:3]):
        return f"'{value}"
    return value


@router.get("/export")
def export_leads_csv(
    lead_ids: Optional[str] = Query(default=None, description="Comma-separated lead IDs"),
    status: Optional[str] = None,
    validation_status: Optional[str] = None,
    buyer_type: Optional[str] = None,
    country: Optional[str] = None,
    demo_filter: str = "all",
    db: Session = Depends(get_db),
):
    q = db.query(Lead)
    if lead_ids:
        ids = [int(x.strip()) for x in lead_ids.split(",") if x.strip().isdigit()]
        if ids:
            q = q.filter(Lead.id.in_(ids))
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

    leads = q.order_by(Lead.id.asc()).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID",
        "Contact Name",
        "Job Title",
        "Company Name",
        "Company Website",
        "Email",
        "Phone",
        "Country",
        "State",
        "City",
        "Industry",
        "Buyer Type",
        "Product Interest",
        "Lead Source",
        "Email Validation Status",
        "AI Classification",
        "Lead Score",
        "Outreach Status",
        "Date Discovered",
        "Last Contacted",
        "Demo Record",
        "Notes",
    ])
    for l in leads:
        row_values = [
            l.id,
            l.contact_name or "",
            l.job_title or "",
            l.company_name,
            l.company_website or "",
            l.email or "",
            l.phone or "",
            l.country,
            l.state or "",
            l.city or "",
            l.industry or "",
            l.buyer_type or "",
            l.product_interest or "",
            l.lead_source or "",
            l.email_validation_status,
            l.ai_classification or "",
            l.lead_score,
            l.outreach_status,
            l.date_discovered.isoformat() if l.date_discovered else "",
            l.last_contacted.isoformat() if l.last_contacted else "",
            "Yes" if l.is_demo else "No",
            l.notes or "",
        ]
        writer.writerow([sanitize_csv_cell(v) for v in row_values])

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="global_buyer_intelligence_leads.csv"'},
    )


@router.get("/sample-template")
def download_sample_csv_template():
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Contact Name",
        "Job Title",
        "Company Name",
        "Company Website",
        "Email",
        "Phone",
        "Country",
        "State",
        "City",
        "Industry",
        "Buyer Type",
        "Product Interest",
        "Lead Source",
        "Notes",
    ])
    writer.writerow([
        "Ava Richardson",
        "Purchasing Manager",
        "Sedona Harmonic Living (Sample)",
        "https://sedonaharmonic.example",
        "ava@sedonaharmonic.example",
        "+1 (928) 555-0192",
        "United States",
        "Arizona",
        "Sedona",
        "Wellness & Sound Healing",
        "Wellness store",
        "Hand-Hammered Singing Bowls",
        "CSV Import Template",
        "Sample row — replace with real researched buyer data.",
    ])
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="buyer_import_template.csv"'},
    )

