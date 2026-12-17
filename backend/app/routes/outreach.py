import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..config import get_settings
from ..database import get_db
from ..models import Campaign, EmailHistory, EmailTemplate, Lead, UploadedFile, UserSetting
from ..schemas import (
    CampaignOut,
    EmailHistoryOut,
    EmailReplyUpdateRequest,
    EmailTemplateCreate,
    EmailTemplateOut,
    OutreachPreviewRecipient,
    OutreachPreviewRequest,
    OutreachSendRequest,
    UploadedFileOut,
)
from ..services.email_service import render_template_text, send_via_gmail_oauth

router = APIRouter(prefix="/api/outreach", tags=["Email Outreach"])


@router.get("/templates", response_model=List[EmailTemplateOut])
def list_templates(db: Session = Depends(get_db)):
    return db.query(EmailTemplate).order_by(EmailTemplate.is_default.desc(), EmailTemplate.id.asc()).all()


@router.post("/templates", response_model=EmailTemplateOut, status_code=201)
def create_template(payload: EmailTemplateCreate, db: Session = Depends(get_db)):
    if payload.is_default:
        db.query(EmailTemplate).update({EmailTemplate.is_default: False})
    tpl = EmailTemplate(**payload.model_dump())
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return tpl


@router.delete("/templates/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db)):
    tpl = db.query(EmailTemplate).filter(EmailTemplate.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(tpl)
    db.commit()
    return {"deleted": True, "id": template_id}


@router.get("/attachments", response_model=List[UploadedFileOut])
def list_attachments(db: Session = Depends(get_db)):
    return (
        db.query(UploadedFile)
        .filter(UploadedFile.purpose == "pitch_deck")
        .order_by(UploadedFile.created_at.desc())
        .all()
    )


@router.post("/attachments", response_model=UploadedFileOut, status_code=201)
async def upload_pdf_attachment(file: UploadFile = File(...), db: Session = Depends(get_db)):
    settings = get_settings()
    filename = file.filename or "presentation.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported for product presentation attachments.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")
    if not content[:5].startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="File content does not match valid PDF signature (%PDF).")
    if len(content) > 15 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF attachment exceeds 15 MB limit.")

    stored_name = f"{uuid.uuid4().hex}_{Path(filename).name}"
    dest_path = settings.upload_dir / stored_name
    dest_path.write_bytes(content)

    record = UploadedFile(
        original_filename=Path(filename).name,
        stored_filename=stored_name,
        content_type=file.content_type or "application/pdf",
        size_bytes=len(content),
        file_path=str(dest_path),
        purpose="pitch_deck",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/attachments/{file_id}/view")
def view_attachment(file_id: int, db: Session = Depends(get_db)):
    record = db.query(UploadedFile).filter(UploadedFile.id == file_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Attachment not found")
    path = Path(record.file_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Attachment file missing from disk")
    return FileResponse(
        path=path,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{record.original_filename}"'},
    )


@router.delete("/attachments/{file_id}")
def delete_attachment(file_id: int, db: Session = Depends(get_db)):
    record = db.query(UploadedFile).filter(UploadedFile.id == file_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Attachment not found")
    path = Path(record.file_path)
    if path.exists():
        path.unlink(missing_ok=True)
    db.delete(record)
    db.commit()
    return {"deleted": True, "id": file_id}


def _evaluate_recipients(db: Session, payload: OutreachPreviewRequest) -> tuple[List[OutreachPreviewRecipient], UserSetting, UploadedFile | None]:
    user_setting = db.query(UserSetting).first()
    if not user_setting:
        user_setting = UserSetting()
        db.add(user_setting)
        db.flush()

    sender_name = payload.sender_name or user_setting.sender_name
    attachment = None
    if payload.attachment_id:
        attachment = db.query(UploadedFile).filter(UploadedFile.id == payload.attachment_id).first()

    leads = db.query(Lead).filter(Lead.id.in_(payload.lead_ids)).all()
    existing_history_lead_ids = {
        row[0]
        for row in db.query(EmailHistory.lead_id)
        .filter(EmailHistory.lead_id.in_(payload.lead_ids))
        .distinct()
        .all()
    }

    previews: List[OutreachPreviewRecipient] = []
    for lead in leads:
        already_contacted = (lead.id in existing_history_lead_ids) or (lead.last_contacted is not None)
        can_send = True
        skip_reason = None

        if not lead.email or not lead.email.strip():
            can_send = False
            skip_reason = "No email address on record."
        elif lead.email_validation_status == "Invalid":
            can_send = False
            skip_reason = "Email failed validation (Invalid)."
        elif already_contacted and not payload.allow_already_contacted:
            can_send = False
            skip_reason = "Duplicate outreach prevention: lead already contacted."

        rendered_subject = render_template_text(payload.subject, lead, payload.product_name, sender_name)
        rendered_body = render_template_text(payload.body, lead, payload.product_name, sender_name)

        previews.append(
            OutreachPreviewRecipient(
                lead_id=lead.id,
                company_name=lead.company_name,
                contact_name=lead.contact_name,
                email=lead.email,
                email_validation_status=lead.email_validation_status,
                already_contacted=already_contacted,
                can_send=can_send,
                skip_reason=skip_reason,
                rendered_subject=rendered_subject,
                rendered_body=rendered_body,
            )
        )
    return previews, user_setting, attachment


@router.post("/preview")
def preview_outreach(payload: OutreachPreviewRequest, db: Session = Depends(get_db)):
    settings = get_settings()
    previews, user_setting, attachment = _evaluate_recipients(db, payload)
    gmail_ready = settings.is_gmail_configured and user_setting.gmail_connected

    return {
        "mode": "gmail_oauth" if gmail_ready else "demo_simulation",
        "gmail_ready": gmail_ready,
        "sender_name": payload.sender_name or user_setting.sender_name,
        "sender_email": user_setting.gmail_connected_email or user_setting.sender_email,
        "attachment": UploadedFileOut.model_validate(attachment) if attachment else None,
        "eligible_count": sum(1 for p in previews if p.can_send),
        "skipped_count": sum(1 for p in previews if not p.can_send),
        "recipients": previews,
    }


@router.post("/send")
def send_outreach(payload: OutreachSendRequest, db: Session = Depends(get_db)):
    if not payload.confirmed_by_user:
        raise HTTPException(
            status_code=400,
            detail="Explicit user confirmation is required before sending or logging outreach emails.",
        )

    settings = get_settings()
    previews, user_setting, attachment = _evaluate_recipients(db, payload)
    gmail_ready = settings.is_gmail_configured and user_setting.gmail_connected
    sender_name = payload.sender_name or user_setting.sender_name
    sender_email = user_setting.gmail_connected_email or user_setting.sender_email
    attachment_path = Path(attachment.file_path) if attachment else None
    attachment_filename = attachment.original_filename if attachment else None

    eligible = [p for p in previews if p.can_send]
    if not eligible:
        raise HTTPException(
            status_code=400,
            detail="No eligible recipients after validation and duplicate outreach checks.",
        )

    campaign = Campaign(
        name=payload.campaign_name or f"Outreach — {payload.product_name}",
        product_name=payload.product_name,
        target_country="United States",
        status="Active" if gmail_ready else "Demo",
        subject_template=payload.subject,
        body_template=payload.body,
        attachment_id=attachment.id if attachment else None,
        total_recipients=len(eligible),
        sent_count=0,
    )
    db.add(campaign)
    db.flush()

    now = datetime.now(timezone.utc)
    sent_count = 0
    failed_count = 0
    results = []

    lead_map = {l.id: l for l in db.query(Lead).filter(Lead.id.in_([p.lead_id for p in eligible])).all()}

    for item in eligible:
        lead = lead_map[item.lead_id]
        if gmail_ready:
            ok, message_id, err = send_via_gmail_oauth(
                user_setting=user_setting,
                recipient_email=item.email or "",
                subject=item.rendered_subject,
                body_text=item.rendered_body,
                attachment_path=attachment_path,
                attachment_filename=attachment_filename,
            )
            delivery_status = "Sent" if ok else "Failed"
            mode = "gmail_oauth"
            if ok:
                sent_count += 1
                lead.last_contacted = now
                if lead.outreach_status in {"New", "Researched", "Qualified"}:
                    lead.outreach_status = "Contacted"
            else:
                failed_count += 1
        else:
            # Transparent demo mode: clearly logged as Demo Logged, never claims real email delivery
            ok = True
            mode = "demo_simulation"
            delivery_status = "Demo Logged"
            message_id = f"demo-{uuid.uuid4().hex[:12]}"
            err = None
            sent_count += 1
            lead.last_contacted = now
            if lead.outreach_status in {"New", "Researched", "Qualified"}:
                lead.outreach_status = "Contacted"

        history = EmailHistory(
            lead_id=lead.id,
            campaign_id=campaign.id,
            recipient_email=item.email or "",
            subject=item.rendered_subject,
            body_rendered=item.rendered_body,
            sender_name=sender_name,
            sender_email=sender_email,
            attachment_filename=attachment_filename,
            mode=mode,
            delivery_status=delivery_status,
            reply_status="None",
            message_id=message_id,
            error_message=err,
            sent_at=now,
        )
        db.add(history)
        results.append(
            {
                "lead_id": lead.id,
                "email": item.email,
                "delivery_status": delivery_status,
                "mode": mode,
                "error": err,
            }
        )

    campaign.sent_count = sent_count
    if gmail_ready and failed_count == 0:
        campaign.status = "Completed"
    db.commit()

    return {
        "campaign_id": campaign.id,
        "mode": "gmail_oauth" if gmail_ready else "demo_simulation",
        "sent_count": sent_count,
        "failed_count": failed_count,
        "skipped_count": len(previews) - len(eligible),
        "results": results,
    }


@router.get("/history", response_model=List[EmailHistoryOut])
def list_email_history(db: Session = Depends(get_db)):
    rows = (
        db.query(EmailHistory, Lead.company_name, Lead.contact_name)
        .join(Lead, EmailHistory.lead_id == Lead.id)
        .order_by(EmailHistory.sent_at.desc())
        .limit(200)
        .all()
    )
    out = []
    for em, company_name, contact_name in rows:
        data = {c.name: getattr(em, c.name) for c in EmailHistory.__table__.columns}
        data["company_name"] = company_name
        data["contact_name"] = contact_name
        out.append(EmailHistoryOut(**data))
    return out


@router.patch("/history/{history_id}/reply", response_model=EmailHistoryOut)
def update_reply_status(history_id: int, payload: EmailReplyUpdateRequest, db: Session = Depends(get_db)):
    em = db.query(EmailHistory).filter(EmailHistory.id == history_id).first()
    if not em:
        raise HTTPException(status_code=404, detail="Email history record not found")

    em.reply_status = payload.reply_status
    em.replied_at = datetime.now(timezone.utc) if payload.reply_status != "None" else None

    lead = db.query(Lead).filter(Lead.id == em.lead_id).first()
    if lead and payload.reply_status in {"Replied", "Interested", "Not Interested"}:
        lead.outreach_status = payload.reply_status

    db.commit()
    db.refresh(em)
    data = {c.name: getattr(em, c.name) for c in EmailHistory.__table__.columns}
    data["company_name"] = lead.company_name if lead else None
    data["contact_name"] = lead.contact_name if lead else None
    return EmailHistoryOut(**data)


@router.get("/campaigns", response_model=List[CampaignOut])
def list_campaigns(db: Session = Depends(get_db)):
    return db.query(Campaign).order_by(Campaign.created_at.desc()).all()

