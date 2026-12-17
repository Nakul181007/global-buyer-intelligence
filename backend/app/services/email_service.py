import base64
import json
from email import encoders
from email.mime.base import MIMEBase
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Optional, Tuple
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from ..config import get_settings
from ..models import Lead, UserSetting


GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/userinfo.email",
]


def render_template_text(
    template: str,
    lead: Lead,
    product_name: str,
    sender_name: str,
) -> str:
    replacements = {
        "{{company_name}}": lead.company_name or "your team",
        "{{contact_name}}": lead.contact_name or "Purchasing Team",
        "{{product_name}}": product_name or "Hand-Hammered Singing Bowls",
        "{{country}}": lead.country or "United States",
        "{{sender_name}}": sender_name or "Export Sales Team",
    }
    rendered = template
    for key, val in replacements.items():
        rendered = rendered.replace(key, val)
    return rendered


def build_mime_message(
    sender_email: str,
    recipient_email: str,
    subject: str,
    body_text: str,
    attachment_path: Optional[Path] = None,
    attachment_filename: Optional[str] = None,
) -> dict:
    message = MIMEMultipart()
    message["to"] = recipient_email
    message["from"] = sender_email
    message["subject"] = subject
    message.attach(MIMEText(body_text, "plain", "utf-8"))

    if attachment_path and attachment_path.exists():
        with open(attachment_path, "rb") as f:
            part = MIMEBase("application", "pdf")
            part.set_payload(f.read())
        encoders.encode_base64(part)
        filename = attachment_filename or attachment_path.name
        part.add_header("Content-Disposition", f'attachment; filename="{filename}"')
        message.attach(part)

    raw = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")
    return {"raw": raw}


def send_via_gmail_oauth(
    user_setting: UserSetting,
    recipient_email: str,
    subject: str,
    body_text: str,
    attachment_path: Optional[Path] = None,
    attachment_filename: Optional[str] = None,
) -> Tuple[bool, Optional[str], Optional[str]]:
    """
    Sends an email using stored Gmail OAuth2 credentials.
    Returns (success, message_id, error_message).
    """
    settings = get_settings()
    if not settings.is_gmail_configured or not user_setting.gmail_connected or not user_setting.gmail_token_json:
        return False, None, "Gmail OAuth2 is not connected."

    try:
        token_data = json.loads(user_setting.gmail_token_json)
        creds = Credentials.from_authorized_user_info(token_data, GMAIL_SCOPES)
        if creds.expired and creds.refresh_token:
            creds.refresh(Request())
            user_setting.gmail_token_json = creds.to_json()

        service = build("gmail", "v1", credentials=creds, cache_discovery=False)
        sender = user_setting.gmail_connected_email or user_setting.sender_email
        mime_payload = build_mime_message(
            sender_email=sender,
            recipient_email=recipient_email,
            subject=subject,
            body_text=body_text,
            attachment_path=attachment_path,
            attachment_filename=attachment_filename,
        )
        sent = service.users().messages().send(userId="me", body=mime_payload).execute()
        return True, sent.get("id"), None
    except Exception as exc:
        return False, None, str(exc)

