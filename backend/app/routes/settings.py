import secrets
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import RedirectResponse
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from sqlalchemy.orm import Session
from ..config import Settings, get_settings
from ..database import get_db
from ..models import Lead, UserSetting
from ..schemas import UserSettingOut, UserSettingUpdate
from ..services.email_service import GMAIL_SCOPES

router = APIRouter(prefix="/api/settings", tags=["Settings & Integrations"])
_PENDING_OAUTH_STATES: set[str] = set()


def _build_oauth_flow(settings: Settings) -> Flow:
    client_config = {
        "web": {
            "client_id": settings.gmail_client_id,
            "client_secret": settings.gmail_client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [settings.gmail_redirect_uri],
        }
    }
    return Flow.from_client_config(
        client_config,
        scopes=GMAIL_SCOPES,
        redirect_uri=settings.gmail_redirect_uri,
    )


def _get_or_init_setting(db: Session) -> UserSetting:
    setting = db.query(UserSetting).first()
    if not setting:
        setting = UserSetting()
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=UserSettingOut)
def get_user_settings(db: Session = Depends(get_db)):
    settings = get_settings()
    user_setting = _get_or_init_setting(db)
    total_leads = db.query(Lead).count()
    demo_leads = db.query(Lead).filter(Lead.is_demo.is_(True)).count()
    dialect = "postgresql" if "postgresql" in settings.database_url.lower() else "sqlite"

    return UserSettingOut(
        company_name=user_setting.company_name,
        exporter_country=user_setting.exporter_country,
        default_product=user_setting.default_product,
        sender_name=user_setting.sender_name,
        sender_email=user_setting.sender_email,
        gmail_connected=user_setting.gmail_connected,
        gmail_connected_email=user_setting.gmail_connected_email,
        gemini_configured=settings.is_gemini_configured,
        gmail_oauth_configured=settings.is_gmail_configured,
        database_dialect=dialect,
        demo_leads_count=demo_leads,
        total_leads_count=total_leads,
    )


@router.patch("", response_model=UserSettingOut)
def update_user_settings(payload: UserSettingUpdate, db: Session = Depends(get_db)):
    user_setting = _get_or_init_setting(db)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(user_setting, k, v)
    db.commit()
    db.refresh(user_setting)
    return get_user_settings(db)


@router.get("/gmail/auth-url")
def get_gmail_auth_url():
    settings = get_settings()
    if not settings.is_gmail_configured:
        raise HTTPException(
            status_code=400,
            detail="GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET are not configured in backend environment variables.",
        )

    flow = _build_oauth_flow(settings)
    state_token = secrets.token_urlsafe(24)
    if len(_PENDING_OAUTH_STATES) > 100:
        _PENDING_OAUTH_STATES.clear()
    _PENDING_OAUTH_STATES.add(state_token)

    auth_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
        state=state_token,
    )
    return {"auth_url": auth_url}


@router.get("/gmail/callback")
def gmail_oauth_callback(
    code: str,
    state: str = Query(default=""),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not settings.is_gmail_configured:
        raise HTTPException(status_code=400, detail="Gmail OAuth credentials missing.")
    if state not in _PENDING_OAUTH_STATES:
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state token.")
    _PENDING_OAUTH_STATES.discard(state)

    flow = _build_oauth_flow(settings)
    flow.fetch_token(code=code)
    creds = flow.credentials

    connected_email = None
    try:
        oauth2_service = build("oauth2", "v2", credentials=creds, cache_discovery=False)
        info = oauth2_service.userinfo().get().execute()
        connected_email = info.get("email")
    except Exception:
        pass

    user_setting = _get_or_init_setting(db)
    user_setting.gmail_connected = True
    user_setting.gmail_connected_email = connected_email or user_setting.sender_email
    user_setting.gmail_token_json = creds.to_json()
    db.commit()

    return RedirectResponse(url=f"{settings.frontend_url}/outreach?gmail=connected")


@router.post("/gmail/disconnect")
def disconnect_gmail(db: Session = Depends(get_db)):
    user_setting = _get_or_init_setting(db)
    user_setting.gmail_connected = False
    user_setting.gmail_connected_email = None
    user_setting.gmail_token_json = None
    db.commit()
    return {"disconnected": True}

