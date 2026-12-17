from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import get_settings
from .database import Base, SessionLocal, engine
from .routes import ai, dashboard, data_io, discovery, leads, outreach, reports, settings as settings_route, validation
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app_settings = get_settings()

app = FastAPI(
    title="Global Buyer Intelligence API",
    description="AI Export Buyer Discovery, Lead Qualification, Email Validation & Outreach Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=app_settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(discovery.router)
app.include_router(leads.router)
app.include_router(ai.router)
app.include_router(outreach.router)
app.include_router(validation.router)
app.include_router(data_io.router)
app.include_router(reports.router)
app.include_router(settings_route.router)


@app.get("/")
def root_info():
    return {
        "service": app_settings.app_name,
        "docs_url": "/docs",
        "health_url": "/api/health",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": app_settings.app_name,
        "gemini_configured": app_settings.is_gemini_configured,
        "gmail_configured": app_settings.is_gmail_configured,
    }

