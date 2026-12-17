import io
from fastapi.testclient import TestClient
from app.main import app


def test_full_platform_workflows():
    with TestClient(app) as client:
        # 1. Root, Health & Settings
        root = client.get("/")
        assert root.status_code == 200
        assert root.json()["service"] == "Global Buyer Intelligence"

        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        meta = client.get("/api/leads/filters/meta")
        assert meta.status_code == 200
        assert "United States" in meta.json()["countries"]

        settings = client.get("/api/settings")
        assert settings.status_code == 200
        assert settings.json()["demo_leads_count"] >= 25

        # 2. Dashboard overview derived from seeded DB
        dash = client.get("/api/dashboard/overview")
        assert dash.status_code == 200
        dash_data = dash.json()
        assert dash_data["kpis"]["total_leads"] >= 25
        assert "simulated_emails_count" in dash_data["kpis"]
        assert "classified_count" in dash_data["kpis"]
        assert len(dash_data["recent_activity"]) >= 1

        # 3. Buyer Discovery search + history
        disc = client.post(
            "/api/discovery/search",
            json={
                "product_keyword": "Singing bowls",
                "target_country": "United States",
                "buyer_type": "Wellness store",
                "save_search": True,
            },
        )
        assert disc.status_code == 200
        disc_data = disc.json()
        assert len(disc_data["research_links"]) >= 5
        assert len(disc_data["directory_matches"]) >= 1

        # 4. Create Lead + Duplicate Prevention
        create_res = client.post(
            "/api/leads",
            json={
                "contact_name": "Test Buyer",
                "job_title": "Purchasing Director",
                "company_name": "Pytest Wellness Collective",
                "company_website": "https://pytestwellness.example",
                "email": "buyer@pytestwellness.example",
                "country": "United States",
                "state": "Colorado",
                "city": "Boulder",
                "industry": "Wellness & Sound Healing",
                "buyer_type": "Wellness store",
                "product_interest": "Hand-Hammered Singing Bowls",
            },
        )
        assert create_res.status_code == 201
        lead_id = create_res.json()["id"]

        dup_res = client.post(
            "/api/leads",
            json={
                "company_name": "Another Name",
                "email": "BUYER@pytestwellness.example",
                "country": "United States",
            },
        )
        assert dup_res.status_code == 409

        # 5. AI Classification (fallback mode or Gemini)
        ai_res = client.post(
            "/api/ai/classify",
            json={
                "lead_id": lead_id,
                "export_product": "Singing Bowls",
                "target_market": "United States",
                "save_to_lead": True,
            },
        )
        assert ai_res.status_code == 200
        assert 0 <= ai_res.json()["relevance_score"] <= 100

        # 6. Email Validation + Batch CRM Validation
        val_res = client.post(
            "/api/validation/check",
            json={"emails": ["valid@pytestwellness.example", "bad@@email"], "check_mx": False},
        )
        assert val_res.status_code == 200
        statuses = [r["status"] for r in val_res.json()]
        assert statuses[0] == "Valid"
        assert statuses[1] == "Invalid"

        crm_val = client.post(
            "/api/validation/leads",
            json={"lead_ids": [lead_id], "only_unknown": False, "check_mx": False},
        )
        assert crm_val.status_code == 200
        assert crm_val.json()["processed"] == 1

        # 7. Outreach Preview + PDF Magic Bytes + Confirmation Requirement + Send (Demo Mode)
        fake_pdf = client.post(
            "/api/outreach/attachments",
            files={"file": ("evil.pdf", b"not-a-real-pdf", "application/pdf")},
        )
        assert fake_pdf.status_code == 400

        pdf_upload = client.post(
            "/api/outreach/attachments",
            files={"file": ("catalog.pdf", b"%PDF-1.4\n%DemoPDF\n", "application/pdf")},
        )
        assert pdf_upload.status_code == 201
        att_id = pdf_upload.json()["id"]

        pdf_view = client.get(f"/api/outreach/attachments/{att_id}/view")
        assert pdf_view.status_code == 200
        assert pdf_view.headers["content-type"].startswith("application/pdf")

        unconfirmed = client.post(
            "/api/outreach/send",
            json={
                "lead_ids": [lead_id],
                "subject": "Catalog for {{company_name}}",
                "body": "Hi {{contact_name}}, see attached {{product_name}}.",
                "product_name": "Singing Bowls",
                "attachment_id": att_id,
                "confirmed_by_user": False,
            },
        )
        assert unconfirmed.status_code == 400

        confirmed = client.post(
            "/api/outreach/send",
            json={
                "lead_ids": [lead_id],
                "subject": "Catalog for {{company_name}}",
                "body": "Hi {{contact_name}}, see attached {{product_name}}.",
                "product_name": "Singing Bowls",
                "attachment_id": att_id,
                "confirmed_by_user": True,
            },
        )
        assert confirmed.status_code == 200
        assert confirmed.json()["sent_count"] == 1

        # 8. CSV Export & Import Preview
        export_res = client.get("/api/data/export")
        assert export_res.status_code == 200
        assert "Pytest Wellness Collective" in export_res.text

        csv_bytes = io.BytesIO(
            b"Company Name,Email,City\nBoulder Sound Co,sound@bouldersound.example,Boulder\n"
        )
        imp_preview = client.post(
            "/api/data/import/preview",
            files={"file": ("test.csv", csv_bytes, "text/csv")},
        )
        assert imp_preview.status_code == 200
        assert imp_preview.json()["suggested_mapping"]["Company Name"] == "company_name"

        # 9. Reports
        rep = client.get("/api/reports/summary")
        assert rep.status_code == 200
        assert rep.json()["metrics"]["total_leads_discovered"] >= 26

        # Cleanup test lead & attachment
        client.delete(f"/api/leads/{lead_id}")
        client.delete(f"/api/outreach/attachments/{att_id}")

