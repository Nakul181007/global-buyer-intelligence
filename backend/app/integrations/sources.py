from typing import List, Optional
from urllib.parse import quote_plus
from ..config import get_settings
from ..schemas import ResearchLinkOut, SourceConnectorStatusOut


def get_source_connectors_status() -> List[SourceConnectorStatusOut]:
    settings = get_settings()
    return [
        SourceConnectorStatusOut(
            id="manual_research",
            name="Manual Research Launchpad (Google / LinkedIn / Maps / Trade)",
            type="Manual Query Builder",
            status="active",
            description="Generates structured Boolean search queries and direct research links without scraping or fabricating external results.",
        ),
        SourceConnectorStatusOut(
            id="internal_directory",
            name="CRM & Curated Demo Buyer Directory",
            type="Local Database",
            status="active",
            description="Matches against existing database companies and clearly labeled demonstration US buyer records.",
        ),
        SourceConnectorStatusOut(
            id="apollo_api",
            name="Apollo.io B2B Contact Enrichment",
            type="External API Adapter",
            status="active" if bool(settings.apollo_api_key.strip()) else "not_configured",
            description="Pluggable B2B decision-maker search adapter. Disabled until APOLLO_API_KEY is configured.",
            required_env_var="APOLLO_API_KEY",
        ),
        SourceConnectorStatusOut(
            id="google_places",
            name="Google Places / Maps Business API",
            type="External API Adapter",
            status="active" if bool(settings.google_places_api_key.strip()) else "not_configured",
            description="Pluggable local storefront & showroom lookup adapter. Disabled until GOOGLE_PLACES_API_KEY is configured.",
            required_env_var="GOOGLE_PLACES_API_KEY",
        ),
        SourceConnectorStatusOut(
            id="importyeti",
            name="ImportYeti / US Customs Bill of Lading",
            type="Trade Data Adapter",
            status="active" if bool(settings.importyeti_api_key.strip()) else "not_configured",
            description="Pluggable US customs shipment verification adapter. Disabled until IMPORTYETI_API_KEY is configured.",
            required_env_var="IMPORTYETI_API_KEY",
        ),
    ]


def build_manual_research_links(
    product_keyword: str,
    target_country: str = "United States",
    state_region: Optional[str] = None,
    city: Optional[str] = None,
    buyer_type: Optional[str] = None,
    industry: Optional[str] = None,
    contact_role: Optional[str] = None,
) -> List[ResearchLinkOut]:
    location_parts = [p for p in [city, state_region, target_country] if p and p.strip()]
    location_str = " ".join(location_parts)
    buyer_str = buyer_type or "importer OR wholesaler OR retailer"
    industry_str = industry or ""
    role_str = contact_role or '"purchasing manager" OR "buyer" OR "founder"'

    google_query = f'"{product_keyword}" ({buyer_str}) {industry_str} {location_str} contact email'.strip()
    google_query = " ".join(google_query.split())

    linkedin_company_query = f'"{product_keyword}" {buyer_type or ""} {industry_str} {location_str}'.strip()
    linkedin_company_query = " ".join(linkedin_company_query.split())

    linkedin_people_query = f'({role_str}) "{product_keyword}" {location_str}'.strip()
    linkedin_people_query = " ".join(linkedin_people_query.split())

    maps_query = f'{product_keyword} {buyer_type or "store"} in {location_str}'.strip()
    maps_query = " ".join(maps_query.split())

    import_query = f'site:importyeti.com OR site:panjiva.com "{product_keyword}" {target_country}'

    directory_query = f'site:thomasnet.com OR site:faire.com OR site:yellowpages.com "{product_keyword}" {location_str}'

    return [
        ResearchLinkOut(
            platform="Google Search",
            title="Discover Buyer Websites & Contact Pages",
            description="Targeted search for importers, wholesalers, and specialty storefronts carrying similar product lines.",
            url=f"https://www.google.com/search?q={quote_plus(google_query)}",
            query_used=google_query,
        ),
        ResearchLinkOut(
            platform="LinkedIn Companies",
            title="Find Matching Buyer Organizations",
            description="Search LinkedIn company profiles filtered by product category, buyer model, and target geography.",
            url=f"https://www.linkedin.com/search/results/companies/?keywords={quote_plus(linkedin_company_query)}",
            query_used=linkedin_company_query,
        ),
        ResearchLinkOut(
            platform="LinkedIn People",
            title="Locate Purchasing & Merchandising Decision Makers",
            description="Identify buyers, procurement leads, and store owners for personalized outreach.",
            url=f"https://www.linkedin.com/search/results/people/?keywords={quote_plus(linkedin_people_query)}",
            query_used=linkedin_people_query,
        ),
        ResearchLinkOut(
            platform="Google Maps",
            title="Explore Local Showrooms, Wellness & Decor Stores",
            description="Inspect storefront locations, websites, and phone numbers on Google Maps.",
            url=f"https://www.google.com/maps/search/{quote_plus(maps_query)}",
            query_used=maps_query,
        ),
        ResearchLinkOut(
            platform="Import & Customs Records",
            title="Check US Import Shipment Activity",
            description="Search public customs shipment aggregators for active importers of Indian handicrafts and brassware.",
            url=f"https://www.google.com/search?q={quote_plus(import_query)}",
            query_used=import_query,
        ),
        ResearchLinkOut(
            platform="B2B Trade Directories",
            title="Search Faire, Thomasnet & Wholesale Directories",
            description="Find independent retail buyers and wholesale showrooms in B2B directories.",
            url=f"https://www.google.com/search?q={quote_plus(directory_query)}",
            query_used=directory_query,
        ),
    ]

