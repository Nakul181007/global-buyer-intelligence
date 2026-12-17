import re
from typing import List, Optional, Tuple
import dns.exception
import dns.resolver
from sqlalchemy.orm import Session
from ..models import Lead
from ..schemas import EmailValidationResultOut
from .duplicate_service import normalize_email


EMAIL_REGEX = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?"
    r"(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$"
)

ROLE_PREFIXES = {
    "info",
    "sales",
    "support",
    "admin",
    "contact",
    "hello",
    "office",
    "orders",
    "purchasing",
    "buying",
    "wholesale",
    "team",
    "help",
}

DISPOSABLE_DOMAINS = {
    "mailinator.com",
    "guerrillamail.com",
    "tempmail.com",
    "10minutemail.com",
    "yopmail.com",
    "throwawaymail.com",
    "trashmail.com",
}

COMMON_TYPO_DOMAINS = {
    "gmial.com",
    "gamil.com",
    "yaho.com",
    "hotmal.com",
    "outlok.com",
}

RESERVED_DEMO_DOMAINS = {
    "example.com",
    "example.org",
    "example.net",
}


def lookup_mx_records(domain: str, timeout: float = 2.5) -> Tuple[Optional[bool], List[str], str]:
    if domain in RESERVED_DEMO_DOMAINS or domain.endswith(".example"):
        return None, [], "Reserved demonstration domain (.example / example.com) — live DNS MX check skipped."

    resolver = dns.resolver.Resolver()
    resolver.timeout = timeout
    resolver.lifetime = timeout
    try:
        answers = resolver.resolve(domain, "MX")
        hosts = sorted(
            [str(rdata.exchange).rstrip(".") for rdata in answers],
            key=lambda h: h.lower(),
        )
        if hosts:
            return True, hosts[:5], f"Found {len(hosts)} MX record(s)."
        return False, [], "Domain has no MX records."
    except dns.resolver.NXDOMAIN:
        return False, [], "Domain does not exist (NXDOMAIN)."
    except dns.resolver.NoAnswer:
        return False, [], "No MX records published for domain."
    except (dns.resolver.NoNameservers, dns.exception.Timeout, Exception) as exc:
        return None, [], f"DNS MX lookup inconclusive ({type(exc).__name__})."


def validate_single_email(
    db: Session,
    email: str,
    check_mx: bool = True,
) -> EmailValidationResultOut:
    raw = (email or "").strip()
    norm = normalize_email(raw) or ""

    existing_lead = None
    if norm:
        existing_lead = db.query(Lead).filter(Lead.normalized_email == norm).first()

    if not raw or "@" not in raw or not EMAIL_REGEX.match(raw):
        return EmailValidationResultOut(
            email=raw,
            normalized_email=norm,
            status="Invalid",
            syntax_valid=False,
            domain=None,
            has_mx_record=False,
            mx_hosts=[],
            is_role_based=False,
            is_disposable=False,
            is_duplicate_in_db=existing_lead is not None,
            duplicate_lead_id=existing_lead.id if existing_lead else None,
            detail="Email fails RFC syntax validation.",
        )

    local_part, domain = norm.split("@", 1)
    is_role = local_part in ROLE_PREFIXES
    is_disposable = domain in DISPOSABLE_DOMAINS
    is_typo = domain in COMMON_TYPO_DOMAINS

    if is_disposable:
        return EmailValidationResultOut(
            email=raw,
            normalized_email=norm,
            status="Invalid",
            syntax_valid=True,
            domain=domain,
            has_mx_record=None,
            mx_hosts=[],
            is_role_based=is_role,
            is_disposable=True,
            is_duplicate_in_db=existing_lead is not None,
            duplicate_lead_id=existing_lead.id if existing_lead else None,
            detail="Disposable email domain detected.",
        )

    if is_typo:
        return EmailValidationResultOut(
            email=raw,
            normalized_email=norm,
            status="Risky",
            syntax_valid=True,
            domain=domain,
            has_mx_record=None,
            mx_hosts=[],
            is_role_based=is_role,
            is_disposable=False,
            is_duplicate_in_db=existing_lead is not None,
            duplicate_lead_id=existing_lead.id if existing_lead else None,
            detail=f"Domain '{domain}' appears to be a common spelling typo.",
        )

    if domain in RESERVED_DEMO_DOMAINS or domain.endswith(".example"):
        return EmailValidationResultOut(
            email=raw,
            normalized_email=norm,
            status="Valid" if not is_role else "Risky",
            syntax_valid=True,
            domain=domain,
            has_mx_record=None,
            mx_hosts=[],
            is_role_based=is_role,
            is_disposable=False,
            is_duplicate_in_db=existing_lead is not None,
            duplicate_lead_id=existing_lead.id if existing_lead else None,
            detail=(
                "Syntax valid (demonstration domain; live MX lookup not applicable). "
                + ("Role-based inbox detected." if is_role else "Personal/named format.")
            ),
        )

    has_mx: Optional[bool] = None
    mx_hosts: List[str] = []
    mx_note = "MX lookup skipped."
    if check_mx:
        has_mx, mx_hosts, mx_note = lookup_mx_records(domain)

    if has_mx is False:
        status = "Invalid"
    elif has_mx is True:
        status = "Risky" if is_role else "Valid"
    else:
        status = "Risky" if is_role else "Unknown"

    detail_parts = ["Syntax valid.", mx_note]
    if is_role:
        detail_parts.append("Role-based address (e.g., info@/sales@/purchasing@) may have lower reply rates or spam filtering.")

    return EmailValidationResultOut(
        email=raw,
        normalized_email=norm,
        status=status,
        syntax_valid=True,
        domain=domain,
        has_mx_record=has_mx,
        mx_hosts=mx_hosts,
        is_role_based=is_role,
        is_disposable=False,
        is_duplicate_in_db=existing_lead is not None,
        duplicate_lead_id=existing_lead.id if existing_lead else None,
        detail=" ".join(detail_parts),
    )

