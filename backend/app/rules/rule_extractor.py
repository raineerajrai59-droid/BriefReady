import re
from typing import List, Tuple

from app.rules.rule_scanner import _find_whole_matches
from app.schemas.analysis import (
    ProjectType,
    RawLLMExtraction,
    RawLLMRequirementCandidate,
    RuleScanSummary,
)


_EXPLICIT_PHRASE_PATTERNS = [
    # Purpose / core deliverable patterns (bounded to avoid swallowing trailing vague adverbs/clauses)
    (
        re.compile(
            r"\bwebsite\s+for\s+(?:my|our|a|an|the)\s+(?!quickly|fast|soon|asap|urgently)[a-z0-9\-]+"
            r"(?:\s+(?!quickly|fast|soon|asap|urgently|with|and|by|within|using|hosted)[a-z0-9\-]+){0,2}",
            re.IGNORECASE,
        ),
        "purpose",
        "Website purpose & domain",
        "website_purpose",
    ),
    (re.compile(r"\brestaurant\s+website\b", re.IGNORECASE), "purpose", "Restaurant website", "website_purpose"),
    (re.compile(r"\bportfolio\s+website\b", re.IGNORECASE), "purpose", "Portfolio website", "website_purpose"),
    (re.compile(r"\be-?commerce\s+website\b", re.IGNORECASE), "purpose", "E-commerce website", "website_purpose"),
    (re.compile(r"\bonline\s+shopping\s+(?:app|application|website|store)(?:\s+for\s+[a-z0-9\-]+)?", re.IGNORECASE), "purpose", "Online shopping platform", "website_purpose"),
    (re.compile(r"\bfood\s+delivery\s+(?:app|application|platform)\b", re.IGNORECASE), "purpose", "Food delivery application", "target_users"),
    (re.compile(r"\bonline\s+learning\s+(?:platform|website|app)\b", re.IGNORECASE), "purpose", "Online learning platform", "main_purpose"),
    (re.compile(r"\bsocial\s+media\s+(?:app|application|platform)\b", re.IGNORECASE), "purpose", "Social media application", "target_users"),
    (re.compile(r"\bonline\s+(?:store|shop)\b", re.IGNORECASE), "purpose", "Online store / e-commerce storefront", "website_purpose"),
    (
        re.compile(
            r"\b(?:mobile\s+)?app\s+where\s+users\s+can\s+[^.,;!?]{3,65}",
            re.IGNORECASE,
        ),
        "purpose",
        "Core app purpose",
        "core_features",
    ),
    (
        re.compile(
            r"\bmobile\s+app(?:lication)?\s+(?:for|to)\s+(?!quickly|fast|soon|asap|urgently)[a-z0-9\-]+"
            r"(?:\s+(?!quickly|fast|soon|asap|urgently|with|and|by|within|using)[a-z0-9\-]+){0,2}",
            re.IGNORECASE,
        ),
        "purpose",
        "Target app purpose & users",
        "target_users",
    ),
    (re.compile(r"\bfor\s+(?:home\s+tutors|students|teachers|doctors|patients|freelancers|drivers|riders|customers|parents)\b", re.IGNORECASE), "purpose", "Target users", "target_users"),
    (
        re.compile(
            r"\b(?:student|inventory|hospital|clinic|hotel|school|library)\s+management\s+system"
            r"(?:\s+for\s+(?:a|an|my|our)\s+[a-z0-9\-]+(?:\s+[a-z0-9\-]+)?)?",
            re.IGNORECASE,
        ),
        "purpose",
        "Management system scope",
        "main_purpose",
    ),
    (
        re.compile(
            r"\b(?:management|booking|billing|crm|erp|tracking)\s+system"
            r"(?:\s+for\s+(?:a|an|my|our\s+)?[a-z0-9\-]+(?:\s+[a-z0-9\-]+)?)?",
            re.IGNORECASE,
        ),
        "purpose",
        "Core software system",
        "main_purpose",
    ),
    (re.compile(r"\bfor\s+(?:a|an|my|our)\s+(?:small\s+business|restaurant|clinic|startup|company|school|agency)\b", re.IGNORECASE), "scope", "Target business context", None),
]

_SLOT_MAP = {
    "product pages": ("feature", "Product pages", "product_pages"),
    "product page": ("feature", "Product page", "product_pages"),
    "product catalogue": ("feature", "Product catalogue", "product_pages"),
    "product catalog": ("feature", "Product catalog", "product_pages"),
    "shopping cart": ("feature", "Shopping cart", "shopping_cart"),
    "checkout": ("feature", "Checkout flow", "shopping_cart"),
    "online ordering": ("feature", "Online ordering", "online_ordering"),
    "payment integration": ("integration", "Payment integration", None),
    "payment gateway": ("integration", "Payment gateway", None),
    "payment features": ("integration", "Payment features", None),
    "payment": ("integration", "Payment support", None),
    "login": ("feature", "User login", None),
    "authentication": ("feature", "User authentication", None),
    "table booking": ("feature", "Table booking", "table_reservations"),
    "reservation": ("feature", "Reservations", "table_reservations"),
    "menu": ("feature", "Menu display", "required_features"),
    "contact form": ("feature", "Contact form", "required_features"),
    "admin dashboard": ("feature", "Admin dashboard", "admin_dashboard"),
    "admin panel": ("feature", "Admin panel", "admin_dashboard"),
    "inventory management": ("feature", "Inventory management", "core_functionality"),
    "notifications": ("feature", "Notifications", "notifications"),
    "push notifications": ("feature", "Push notifications", "notifications"),
    "android": ("scope", "Android platform", "platforms"),
    "ios": ("scope", "iOS platform", "platforms"),
}


def extract_with_rules_only(
    canonical_text: str,
    project_type: ProjectType,
    rule_scan: RuleScanSummary,
) -> RawLLMExtraction:
    """
    Deterministic Rule-Only Extractor used as fallback when AI extraction is unavailable.
    Produces candidate spans quoting exact substrings from canonical_text.
    """
    candidates: List[RawLLMRequirementCandidate] = []
    seen_spans: List[Tuple[int, int]] = []

    def _add_if_new(start: int, end: int, candidate: RawLLMRequirementCandidate) -> None:
        # Allow overlapping only if not identical; prefer non-overlapping clean spans
        for s, e in seen_spans:
            if start == s and end == e:
                return
            if start >= s and end <= e:
                return
        seen_spans.append((start, end))
        candidates.append(candidate)

    # 1. Vague terms -> captured with exact span so EvidenceVerifier + StatusGate mark Unclear
    for vm in rule_scan.vague_terms:
        # Expand e.g. 'clean design' or 'modern website' slightly? Better: keep the tight phrase
        # like 'clean design' if followed by 'design', otherwise exact vague term!
        phrase = vm.term
        cat_map = {
            "design": "design",
            "timeline": "timeline",
            "budget": "constraint",
            "comparison": "scope",
            "quantity": "scope",
            "quality": "constraint",
            "scope": "scope",
        }
        cat = cat_map.get(vm.category, "scope")
        title_label = f"Unclear {vm.category}: '{vm.term}'"
        slot_hint = "deadline" if vm.category == "timeline" else ("design_references" if vm.category == "design" else None)
        _add_if_new(
            vm.start_char,
            vm.end_char,
            RawLLMRequirementCandidate(
                title=title_label,
                category=cat,  # type: ignore[arg-type]
                supporting_phrase=phrase,
                ambiguity_reason=vm.reason,
                clarification_question=vm.question,
                proposed_deliverable=None,
                checklist_slot_hint=slot_hint,
                priority_hint=vm.priority,
            ),
        )

    # 2. Explicit domain/purpose phrases
    for pattern, cat, title, slot_hint in _EXPLICIT_PHRASE_PATTERNS:
        for m in pattern.finditer(canonical_text):
            s, e = m.start(), m.end()
            # Trim trailing punctuation/spaces
            snippet = canonical_text[s:e].strip(" .,:;!?")
            if not snippet:
                continue
            adj_s = canonical_text.find(snippet, s)
            adj_e = adj_s + len(snippet)
            _add_if_new(
                adj_s,
                adj_e,
                RawLLMRequirementCandidate(
                    title=title,
                    category=cat,  # type: ignore[arg-type]
                    supporting_phrase=snippet,
                    proposed_deliverable=title,
                    checklist_slot_hint=slot_hint,
                    priority_hint="HIGH",
                ),
            )

    # 3. Explicit features & integrations
    for phrase in rule_scan.explicit_features_detected + rule_scan.integrations_detected:
        matches = _find_whole_matches(canonical_text, phrase)
        if not matches:
            continue
        s, e = matches[0]
        lower_p = phrase.lower()
        cat, nice_title, slot_hint = _SLOT_MAP.get(
            lower_p,
            ("feature", phrase[:1].upper() + phrase[1:], None),
        )
        _add_if_new(
            s,
            e,
            RawLLMRequirementCandidate(
                title=nice_title,
                category=cat,  # type: ignore[arg-type]
                supporting_phrase=canonical_text[s:e],
                proposed_deliverable=nice_title,
                checklist_slot_hint=slot_hint,
                priority_hint="HIGH" if cat in {"feature", "integration"} else "MEDIUM",
            ),
        )

    # 4. Named technologies
    for tech in rule_scan.technologies_detected:
        matches = _find_whole_matches(canonical_text, tech)
        if not matches:
            continue
        s, e = matches[0]
        slot_hint = "platforms" if tech.lower() in {"android", "ios", "react native", "flutter"} else "required_technologies"
        _add_if_new(
            s,
            e,
            RawLLMRequirementCandidate(
                title=f"Technology / Platform: {tech}",
                category="constraint",
                supporting_phrase=canonical_text[s:e],
                proposed_deliverable=None,
                checklist_slot_hint=slot_hint,
                priority_hint="MEDIUM",
            ),
        )

    # 5. Concrete dates & numbers
    for dt in rule_scan.dates_detected:
        idx = canonical_text.find(dt)
        if idx != -1:
            _add_if_new(
                idx,
                idx + len(dt),
                RawLLMRequirementCandidate(
                    title=f"Target timeline: {dt}",
                    category="timeline",
                    supporting_phrase=dt,
                    checklist_slot_hint="deadline",
                    priority_hint="HIGH",
                ),
            )

    for num in rule_scan.numbers_detected:
        idx = canonical_text.find(num)
        if idx != -1:
            slot_hint = "number_of_pages" if "page" in num.lower() else ("product_catalogue_size" if "product" in num.lower() or "sku" in num.lower() else None)
            _add_if_new(
                idx,
                idx + len(num),
                RawLLMRequirementCandidate(
                    title=f"Specified quantity: {num}",
                    category="scope",
                    supporting_phrase=num,
                    checklist_slot_hint=slot_hint,
                    priority_hint="HIGH",
                ),
            )

    return RawLLMExtraction(
        detected_project_type=project_type,
        project_summary=None,
        candidates=candidates,
        optional_deliverable_suggestions=[],
    )
