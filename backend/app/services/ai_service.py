import json
import re
from typing import Any, Dict, Optional
import httpx
from ..config import get_settings


def _rule_based_classify(
    company_name: str,
    export_product: str,
    target_market: str,
    contact_name: Optional[str] = None,
    job_title: Optional[str] = None,
    website: Optional[str] = None,
    industry: Optional[str] = None,
    buyer_type: Optional[str] = None,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    combined = " ".join(
        filter(
            None,
            [company_name, job_title, website, industry, buyer_type, notes],
        )
    ).lower()

    individual_signals = ["gmail.com", "yahoo.com", "hotmail.com", "freelance", "student", "personal blog"]
    business_signals = [
        "llc", "inc", "ltd", "corp", "co.", "company", "store", "shop", "studio",
        "gallery", "wholesale", "import", "distribut", "wellness", "decor", "boutique",
        "showroom", "emporium", "supply", "trading", "merchants",
    ]
    is_business = True
    if any(sig in combined for sig in individual_signals) and not any(sig in combined for sig in business_signals):
        is_business = False

    # Product & buyer relevance scoring
    high_fit_keywords = [
        "singing bowl", "sound healing", "meditation", "mindfulness", "yoga",
        "wellness", "holistic", "ayurveda", "tibetan", "himalayan", "metaphysical",
        "spiritual", "spa", "aromatherapy", "home decor", "artisan", "handcrafted",
        "import", "wholesal", "distribut", "showroom", "gift", "boho", "fair trade",
    ]
    product_tokens = [t for t in re.split(r"[^a-z0-9]+", export_product.lower()) if len(t) > 3]
    all_keywords = set(high_fit_keywords + product_tokens)

    matched_keywords = [kw for kw in all_keywords if kw in combined]

    inferred_category = buyer_type or "Retailer"
    if "import" in combined:
        inferred_category = "Importer"
    elif "wholesal" in combined:
        inferred_category = "Wholesaler"
    elif "distribut" in combined:
        inferred_category = "Distributor"
    elif "showroom" in combined:
        inferred_category = "Showroom"
    elif any(k in combined for k in ["wellness", "yoga", "spa", "sound healing", "meditation"]):
        inferred_category = "Wellness store"
    elif "purchasing" in combined or "buyer" in combined or "merchandis" in combined:
        inferred_category = "Purchasing manager"
    elif any(k in combined for k in ["retail", "boutique", "gift", "decor", "store", "shop"]):
        inferred_category = "Retailer"

    base_score = 42
    if is_business:
        base_score += 12
    base_score += min(32, len(matched_keywords) * 7)

    if inferred_category in {"Importer", "Wholesaler", "Distributor"}:
        base_score += 10
    elif inferred_category in {"Wellness store", "Showroom", "Purchasing manager"}:
        base_score += 7

    if job_title and any(r in job_title.lower() for r in ["buyer", "purchasing", "procurement", "owner", "founder", "director", "merchandising"]):
        base_score += 6

    score = max(10, min(97, base_score))
    is_relevant = score >= 58 and is_business

    if matched_keywords:
        kw_str = ", ".join(sorted(matched_keywords)[:5])
        why = (
            f"Company profile aligns with {export_product} via domain/industry signals ({kw_str}). "
            f"Categorized as {inferred_category} operating in {target_market}."
        )
    else:
        why = (
            f"Limited explicit keyword overlap with {export_product}; classified conservatively as {inferred_category}. "
            f"Manual website verification recommended before bulk outreach."
        )

    summary = (
        f"{company_name} appears to be a {'B2B commercial ' if is_business else 'non-commercial/individual '}"
        f"{inferred_category.lower()} prospect in {target_market} with a rule-based fit score of {score}/100."
    )

    if score >= 80:
        next_action = "Validate decision-maker email and send personalized product catalog PDF with wholesale MOQ pricing."
    elif score >= 60:
        next_action = "Review product assortment on company website, confirm buyer contact, and queue tailored intro email."
    else:
        next_action = "Verify whether company sources imported home/wellness goods before allocating outreach capacity."

    return {
        "provider_mode": "rule_based_fallback",
        "model_name": "deterministic-export-scorer-v1",
        "is_business": is_business,
        "is_relevant": is_relevant,
        "buyer_category": inferred_category,
        "relevance_score": score,
        "qualification_summary": summary,
        "why_relevant": why,
        "recommended_next_action": next_action,
    }


async def classify_prospect(
    company_name: str,
    export_product: str = "Singing Bowls & Home Wellness Decor",
    target_market: str = "United States",
    contact_name: Optional[str] = None,
    job_title: Optional[str] = None,
    website: Optional[str] = None,
    industry: Optional[str] = None,
    buyer_type: Optional[str] = None,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    settings = get_settings()

    if not settings.is_gemini_configured:
        return _rule_based_classify(
            company_name=company_name,
            export_product=export_product,
            target_market=target_market,
            contact_name=contact_name,
            job_title=job_title,
            website=website,
            industry=industry,
            buyer_type=buyer_type,
            notes=notes,
        )

    prompt = f"""You are an international B2B export intelligence analyst helping an Indian manufacturer export {export_product} to {target_market}.
Analyze the following prospective buyer and return strictly valid JSON (no markdown fences) with keys:
- is_business (boolean)
- is_relevant (boolean)
- buyer_category (one of: Importer, Distributor, Wholesaler, Retailer, Showroom, Wellness store, Purchasing manager, Other)
- relevance_score (integer 0 to 100)
- qualification_summary (concise 1-2 sentence assessment)
- why_relevant (concise explanation grounded only in the provided data)
- recommended_next_action (concrete next step for the exporter)

Prospect Data:
- Company Name: {company_name}
- Contact Name: {contact_name or 'Unknown'}
- Job Title: {job_title or 'Unknown'}
- Website: {website or 'Unknown'}
- Industry: {industry or 'Unknown'}
- Stated Buyer Type: {buyer_type or 'Unknown'}
- Notes: {notes or 'None'}
"""

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent?key={settings.gemini_api_key}"
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                url,
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.2,
                        "responseMimeType": "application/json",
                    },
                },
            )
            resp.raise_for_status()
            payload = resp.json()
            text = payload["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            return {
                "provider_mode": "gemini",
                "model_name": settings.gemini_model,
                "is_business": bool(parsed.get("is_business", True)),
                "is_relevant": bool(parsed.get("is_relevant", True)),
                "buyer_category": str(parsed.get("buyer_category") or buyer_type or "Other"),
                "relevance_score": max(0, min(100, int(parsed.get("relevance_score", 65)))),
                "qualification_summary": str(parsed.get("qualification_summary", "")),
                "why_relevant": str(parsed.get("why_relevant", "")),
                "recommended_next_action": str(parsed.get("recommended_next_action", "")),
            }
    except Exception:
        fallback = _rule_based_classify(
            company_name=company_name,
            export_product=export_product,
            target_market=target_market,
            contact_name=contact_name,
            job_title=job_title,
            website=website,
            industry=industry,
            buyer_type=buyer_type,
            notes=notes,
        )
        fallback["qualification_summary"] += " (Gemini API call failed; rule-based fallback used.)"
        return fallback

