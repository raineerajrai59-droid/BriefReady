import json
import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Tuple

from app.schemas.analysis import ProjectType, ProjectTypeHint, RuleScanSummary, VagueMatch


_RULES_DIR = Path(__file__).resolve().parent


@lru_cache
def load_vague_terms_config() -> dict:
    with open(_RULES_DIR / "vague_terms.json", "r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache
def load_checklists_config() -> dict:
    with open(_RULES_DIR / "project_checklists.json", "r", encoding="utf-8") as f:
        return json.load(f)


_DATE_PATTERNS = [
    re.compile(r"\b\d{4}-\d{2}-\d{2}\b"),
    re.compile(r"\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b"),
    re.compile(
        r"\b(?:\d{1,2}\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|"
        r"jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
        r"(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b", re.IGNORECASE),
    re.compile(r"\bby\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|next\s+\w+|end\s+of\s+\w+)\b", re.IGNORECASE),
    re.compile(r"\bQ[1-4]\s*(?:20\d{2})?\b", re.IGNORECASE),
]

_NUMBER_PATTERNS = [
    re.compile(r"\b\d+(?:,\d{3})*(?:\.\d+)?\s*(?:pages?|screens?|products?|items?|skus?|users?|roles?|languages?|categories|vendors?)\b", re.IGNORECASE),
    re.compile(r"(?:\$|€|£|₹|USD|INR|EUR)\s*\d+(?:,\d{3})*(?:\.\d+)?[kKmM]?\b"),
    re.compile(r"\b\d+(?:,\d{3})*\s*(?:dollars|rupees|euros|pounds)\b", re.IGNORECASE),
]

_TECH_LIST = [
    "React Native", "React", "Next.js", "Vue", "Angular", "TypeScript", "Tailwind",
    "Python", "FastAPI", "Django", "Flask", "Node.js", "Express", "PostgreSQL", "Postgres",
    "MySQL", "SQLite", "MongoDB", "Firebase", "Supabase", "WordPress", "Shopify",
    "WooCommerce", "Webflow", "Wix", "Flutter", "Swift", "Kotlin", "Android", "iOS",
    "Stripe", "Razorpay", "PayPal", "AWS", "Vercel", "Netlify", "Docker", "Google Maps",
]

_INTEGRATION_LIST = [
    "payment integration", "payment gateway", "payments", "payment",
    "login", "authentication", "sign in", "signup", "oauth", "google sign-in", "otp",
    "google maps", "gps tracking", "live tracking", "push notifications", "notifications",
    "sms", "email notifications", "whatsapp", "analytics", "crm", "pos",
    "csv import", "csv export", "pdf export", "barcode scanner",
]

_FEATURE_LIST = [
    "product pages", "product page", "product catalogue", "product catalog",
    "shopping cart", "checkout", "wishlist", "order tracking", "customer accounts",
    "admin dashboard", "admin panel", "inventory management", "stock alerts",
    "table booking", "reservation", "menu", "online ordering", "contact form",
    "booking", "scheduling", "search", "filters", "ratings", "reviews",
    "user profiles", "chat", "messaging", "reporting", "invoicing", "dashboard",
]

_PROJECT_TYPE_SIGNALS: Dict[ProjectType, List[Tuple[str, int]]] = {
    "ecommerce": [
        ("e-commerce", 5), ("ecommerce", 5), ("online store", 5), ("online shop", 5),
        ("online shopping", 5), ("shopping application", 5), ("shopping app", 5),
        ("clothes", 3), ("clothing", 3), ("fashion", 3),
        ("product pages", 4), ("product page", 4), ("shopping cart", 4), ("checkout", 4),
        ("catalogue", 3), ("catalog", 3), ("shipping", 3), ("skus", 4), ("shopify", 4),
        ("woocommerce", 4), ("add to cart", 4), ("payment integration", 2),
    ],
    "mobile_app": [
        ("mobile app", 5), ("mobile application", 5), ("food delivery", 5), ("delivery application", 5),
        ("cab booking", 5), ("social media application", 5), ("social media app", 5),
        ("android", 4), ("ios", 4), ("iphone", 4), ("app store", 4), ("play store", 4),
        ("flutter", 4), ("react native", 4), ("push notifications", 3), ("like uber", 4),
        ("app like", 4), ("build an app", 4), ("app for", 3),
    ],
    "website": [
        ("website", 4), ("web site", 4), ("landing page", 4), ("portfolio", 4),
        ("learning platform", 4), ("online learning", 4), ("booking website", 4),
        ("restaurant", 3), ("menu", 2), ("table booking", 3), ("pages", 2),
        ("company site", 4), ("blog", 3), ("wordpress", 3), ("webflow", 3),
        ("domain", 2), ("contact form", 2),
    ],
    "general_software": [
        ("inventory management", 5), ("hospital management", 5), ("student management", 5),
        ("management system", 4), ("erp", 4), ("crm", 4),
        ("internal tool", 4), ("desktop app", 4), ("software", 3), ("billing system", 4),
        ("pos system", 4), ("reporting tool", 3), ("workflow automation", 4),
        ("database", 2), ("csv", 2), ("small business", 2), ("dashboard", 2),
    ],
}


@dataclass
class DetectedProjectType:
    project_type: ProjectType
    confidence: str
    reason: str


def _find_whole_matches(text: str, phrase: str) -> List[Tuple[int, int]]:
    escaped = re.escape(phrase)
    # Use word boundary when phrase starts/ends with word char
    prefix = r"\b" if re.match(r"^\w", phrase) else ""
    suffix = r"\b" if re.search(r"\w$", phrase) else ""
    pattern = re.compile(f"{prefix}{escaped}{suffix}", re.IGNORECASE)
    return [(m.start(), m.end()) for m in pattern.finditer(text)]


def scan_request_rules(canonical_text: str) -> RuleScanSummary:
    """Step 2: Deterministic rule scan for vague terms, dates, numbers, tech, integrations, features."""
    vague_cfg = load_vague_terms_config()
    vague_matches: List[VagueMatch] = []
    occupied_spans: List[Tuple[int, int]] = []

    # Sort longest terms first so 'user friendly' or 'like uber' matches before shorter substrings
    sorted_terms = sorted(vague_cfg["terms"], key=lambda t: len(t["term"]), reverse=True)
    for item in sorted_terms:
        for start, end in _find_whole_matches(canonical_text, item["term"]):
            if any(not (end <= s or start >= e) for s, e in occupied_spans):
                continue
            occupied_spans.append((start, end))
            vague_matches.append(
                VagueMatch(
                    term=canonical_text[start:end],
                    category=item["category"],
                    priority=item["priority"],
                    start_char=start,
                    end_char=end,
                    reason=item["reason"],
                    question=item["question"],
                )
            )

    vague_matches.sort(key=lambda m: m.start_char)

    dates_detected: List[str] = []
    for pat in _DATE_PATTERNS:
        for m in pat.finditer(canonical_text):
            val = m.group(0).strip()
            if val and val not in dates_detected:
                dates_detected.append(val)

    numbers_detected: List[str] = []
    for pat in _NUMBER_PATTERNS:
        for m in pat.finditer(canonical_text):
            val = m.group(0).strip()
            if val and val not in numbers_detected:
                numbers_detected.append(val)

    technologies_detected: List[str] = []
    for tech in _TECH_LIST:
        matches = _find_whole_matches(canonical_text, tech)
        if matches:
            s, e = matches[0]
            technologies_detected.append(canonical_text[s:e])

    integrations_detected: List[str] = []
    for integ in _INTEGRATION_LIST:
        matches = _find_whole_matches(canonical_text, integ)
        if matches:
            s, e = matches[0]
            matched_text = canonical_text[s:e]
            if matched_text.lower() not in [x.lower() for x in integrations_detected]:
                integrations_detected.append(matched_text)

    features_detected: List[str] = []
    for feat in _FEATURE_LIST:
        matches = _find_whole_matches(canonical_text, feat)
        if matches:
            s, e = matches[0]
            matched_text = canonical_text[s:e]
            if matched_text.lower() not in [x.lower() for x in features_detected]:
                features_detected.append(matched_text)

    return RuleScanSummary(
        vague_terms=vague_matches,
        dates_detected=dates_detected,
        numbers_detected=numbers_detected,
        technologies_detected=technologies_detected,
        integrations_detected=integrations_detected,
        explicit_features_detected=features_detected,
    )


def resolve_project_type(
    canonical_text: str,
    project_type_hint: ProjectTypeHint,
    llm_detected_type: ProjectType | None = None,
) -> DetectedProjectType:
    """Resolve final project type deterministically with general_software fallback."""
    if project_type_hint != "auto":
        labels = load_checklists_config()["project_types"]
        label = labels[project_type_hint]["label"]
        return DetectedProjectType(
            project_type=project_type_hint,
            confidence="high",
            reason=f"Selected explicitly by user ({label}).",
        )

    lowered = canonical_text.lower()
    scores: Dict[ProjectType, int] = {
        "website": 0,
        "ecommerce": 0,
        "mobile_app": 0,
        "general_software": 0,
    }
    matched_terms: Dict[ProjectType, List[str]] = {k: [] for k in scores}

    for ptype, signals in _PROJECT_TYPE_SIGNALS.items():
        for phrase, weight in signals:
            if _find_whole_matches(lowered, phrase):
                scores[ptype] += weight
                matched_terms[ptype].append(phrase)

    # Disambiguation: e-commerce signals override generic 'website' when store/products/e-commerce present
    if scores["ecommerce"] >= 4 and scores["website"] > 0 and any(
        kw in lowered for kw in ["online store", "online shop", "product", "e-commerce", "ecommerce"]
    ):
        scores["ecommerce"] += 2

    best_type = max(scores, key=lambda k: scores[k])
    best_score = scores[best_type]
    runner_up_score = sorted(scores.values(), reverse=True)[1]

    if best_score == 0:
        if llm_detected_type and llm_detected_type in scores:
            return DetectedProjectType(
                project_type=llm_detected_type,
                confidence="low",
                reason=f"No strong keyword signal found; using AI type hint '{llm_detected_type}' with checklist review.",
            )
        return DetectedProjectType(
            project_type="general_software",
            confidence="low",
            reason="Request did not specify platform clearly; applied General Software fallback checklist.",
        )

    confidence = "high" if best_score >= 5 and (best_score - runner_up_score) >= 2 else "medium"
    terms_preview = ", ".join(matched_terms[best_type][:3])
    return DetectedProjectType(
        project_type=best_type,
        confidence=confidence,
        reason=f"Detected from explicit signals in request ({terms_preview}).",
    )
