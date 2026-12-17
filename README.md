# Global Buyer Intelligence — AI Export Buyer Discovery & Outreach Platform

A full-stack B2B SaaS platform built for Indian exporters (demonstrated with **Hand-Hammered Singing Bowls, Brassware, Wellness & Home Decor** targeting **United States** importers, wholesalers, retailers, wellness stores, and showrooms).

---

## Key Capabilities

1. **Executive Dashboard (`/`)**
   - Real-time KPIs derived directly from the database: Total Discovered Leads, Verified Emails, Potential Buyers, Emails Sent, Replies Received, and Conversion Rate.
   - Interactive Recharts visualizations: 30-day cumulative discovery trend, 14-day outreach performance, target states/countries, industry breakdown, and lead quality distribution.
   - Dynamic pending pipeline tasks and quick actions.
2. **Buyer Discovery (`/discovery`)**
   - Structured buyer search across product keywords, country, state, city, buyer type, industry, company size, and contact role.
   - **Manual Research Launchpad**: Generates Boolean queries and one-click external links to Google Search, LinkedIn Companies, LinkedIn People, Google Maps, ImportYeti/Customs, and B2B trade directories—never scraping or fabricating external search results.
   - Search History & Saved Searches persisted in SQLite.
   - Modular `SourceConnector` architecture with clear status badges for optional external APIs (`APOLLO_API_KEY`, `GOOGLE_PLACES_API_KEY`, `IMPORTYETI_API_KEY`).
3. **Lead CRM Database (`/leads`)**
   - Powered by TanStack Table with multi-column sorting, search, filtering, pagination, bulk actions, duplicate detection (normalized email + domain/company matching), Add/Edit modal (React Hook Form + Zod), and a full Lead Detail Drawer with contact & AI history.
   - Lead lifecycle stages: `New`, `Researched`, `Qualified`, `Contacted`, `Replied`, `Interested`, `Not Interested`, `Converted`.
4. **AI Lead Classification (`/ai-classification`)**
   - Integrates with **Google Gemini API** (`GEMINI_API_KEY`) to evaluate B2B vs individual status, product relevance, buyer category, 0–100 relevance score, qualification summary, and next recommended action.
   - Includes a **transparent rule-based fallback classifier** when no Gemini API key is configured.
   - Supports single-lead, custom prospect, and bulk classification with persisted audit history.
5. **Email Validation (`/email-validation`)**
   - RFC syntax validation, disposable & typo domain checks, role-based inbox detection (`info@`, `sales@`, `purchasing@`), DNS MX record lookup via `dnspython`, and CRM duplicate detection.
   - Statuses: `Valid`, `Invalid`, `Risky`, `Unknown`, with clear technical disclosure that syntax/MX verification does not guarantee inbox existence or delivery.
6. **Email Outreach (`/outreach`)**
   - Template library with personalization tokens (`{{company_name}}`, `{{contact_name}}`, `{{product_name}}`, `{{country}}`, `{{sender_name}}`).
   - Product presentation PDF upload & attachment support.
   - Duplicate outreach prevention & invalid email blocking.
   - Mandatory **Preview & User Confirmation** modal before any message is dispatched or logged.
   - **Gmail API OAuth2** integration + transparent **Demo Simulation Mode** when OAuth credentials are not configured.
7. **Import / Export Data (`/import-export`)**
   - CSV upload with automatic column mapping suggestions, manual mapping overrides, row preview, duplicate detection (`skip` or `update` policy), and sample CSV template download.
   - Filtered CSV export.
8. **Reports & Analytics (`/reports`)**
   - Filterable export metrics and downloadable CSV reports (Leads & Outreach Performance).

---

## Project Structure

```text
├── .env.example
├── README.md
├── sample_data/
│   └── us_singing_bowl_buyers_sample.csv
├── backend/
│   ├── requirements.txt
│   ├── init_db.py
│   ├── tests/
│   │   └── test_api.py
│   └── app/
│       ├── main.py
│       ├── config.py
│       ├── database.py
│       ├── models.py
│       ├── schemas.py
│       ├── seed.py
│       ├── integrations/
│       │   └── sources.py
│       ├── services/
│       │   ├── ai_service.py
│       │   ├── duplicate_service.py
│       │   ├── email_service.py
│       │   └── validation_service.py
│       └── routes/
│           ├── ai.py
│           ├── dashboard.py
│           ├── data_io.py
│           ├── discovery.py
│           ├── leads.py
│           ├── outreach.py
│           ├── reports.py
│           ├── settings.py
│           └── validation.py
└── frontend/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── types/
        ├── lib/
        ├── hooks/
        ├── components/
        └── pages/
```

---

## Setup & Run Instructions

### 1. Environment Configuration
Copy `.env.example` to `.env` in the repository root (optional—the app runs immediately out-of-the-box with SQLite, Demo Mode outreach, and the rule-based AI fallback):

```bash
cp .env.example .env
```

### 2. Backend Setup (FastAPI + SQLAlchemy + SQLite)

Using `uv` (or Python 3.11+ `venv`):

```powershell
cd backend
uv venv .venv --python 3.12
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.\.venv\Scripts\python.exe init_db.py
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

FastAPI Swagger API Docs will be available at: `http://localhost:8000/docs`

### 3. Frontend Setup (React + Vite + TypeScript + Tailwind)

```powershell
cd frontend
npm install
npm run dev
```

Open the application at: `http://localhost:5173`

### 4. Running Backend Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

---

## API Endpoints Overview

| Area | Endpoint | Purpose |
| :--- | :--- | :--- |
| Health | `GET /api/health` | Service & integration readiness |
| Dashboard | `GET /api/dashboard/overview` | Executive KPIs, charts, recent activity, pending tasks |
| Discovery | `POST /api/discovery/search` | Generate research links & match local directory |
| Discovery | `GET /api/discovery/history` | Saved & recent discovery queries |
| Leads CRM | `GET /api/leads`, `POST /api/leads` | Paginated search, sort, filter, duplicate-checked create |
| Leads CRM | `GET / PATCH / DELETE /api/leads/{id}` | Lead detail, update, delete |
| Leads CRM | `POST /api/leads/bulk-action` | Bulk status, AI classify, validate, delete |
| AI | `POST /api/ai/classify`, `POST /api/ai/classify-bulk` | Gemini / fallback qualification |
| Validation | `POST /api/validation/check`, `POST /api/validation/leads` | Syntax, MX lookup & DB duplicate check |
| Outreach | `POST /api/outreach/attachments` | Upload PDF presentation |
| Outreach | `POST /api/outreach/preview`, `POST /api/outreach/send` | Preview & confirmed dispatch (Gmail OAuth or Demo) |
| Outreach | `GET /api/outreach/history`, `PATCH /api/outreach/history/{id}/reply` | Track delivery & replies |
| Data I/O | `POST /api/data/import/preview`, `POST /api/data/import/commit` | CSV mapping & duplicate-safe import |
| Data I/O | `GET /api/data/export` | Download filtered leads CSV |
| Reports | `GET /api/reports/summary`, `GET /api/reports/export-outreach-csv` | Reporting metrics & CSV export |
| Settings | `GET / PATCH /api/settings`, `GET /api/settings/gmail/auth-url` | Exporter profile & Gmail OAuth2 |

---

## Optional External Credentials

- **Gemini AI (`GEMINI_API_KEY`)**: Obtain from Google AI Studio. Without it, the platform transparently runs the deterministic `rule_based_fallback` classifier.
- **Gmail OAuth2 (`GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`)**: Create a Web Application OAuth2 Client in Google Cloud Console with the `gmail.send` scope and redirect URI `http://localhost:8000/api/settings/gmail/callback`. Without it, outreach runs in transparent **Demo Simulation Mode**.
- **PostgreSQL (`DATABASE_URL`)**: Switch from SQLite by setting `DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/dbname`.

---

## Demonstration Data Notice

The database initializes with **28 clearly marked DEMONSTRATION buyer records** across US cities (using `.example` domains). All dashboard metrics, charts, and outreach history entries are computed from real database rows.

