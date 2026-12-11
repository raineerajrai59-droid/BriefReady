from typing import Dict, List, Optional

from app.rules.rule_scanner import load_checklists_config
from app.schemas.analysis import (
    BriefSection,
    ClarificationQuestion,
    DeliverableItem,
    FinalBriefRequest,
    FinalBriefResponse,
    FindingItem,
    ProjectBrief,
    ProjectType,
)


_SECTION_ORDER = [
    ("project_overview", "Project Overview"),
    ("project_type", "Project Type"),
    ("confirmed_scope", "Confirmed Scope"),
    ("confirmed_deliverables", "Confirmed Deliverables"),
    ("features", "Features"),
    ("design_direction", "Design Direction"),
    ("timeline", "Timeline"),
    ("responsibilities", "Responsibilities"),
    ("open_decisions", "Open Decisions"),
    ("acceptance_criteria", "Acceptance Criteria"),
]


def _category_to_section(finding: FindingItem) -> str:
    if finding.brief_section in {title for _, title in _SECTION_ORDER}:
        return finding.brief_section
    mapping = {
        "purpose": "Project Overview",
        "scope": "Confirmed Scope",
        "deliverable": "Confirmed Deliverables",
        "feature": "Features",
        "integration": "Features",
        "design": "Design Direction",
        "timeline": "Timeline",
        "responsibility": "Responsibilities",
        "decision": "Open Decisions",
        "acceptance": "Acceptance Criteria",
        "constraint": "Confirmed Scope",
    }
    return mapping.get(finding.category, "Confirmed Scope")


def compose_project_brief(
    project_type: ProjectType,
    project_type_reason: str,
    findings: List[FindingItem],
    deliverables: List[DeliverableItem],
) -> ProjectBrief:
    """
    Step 9: Confirmed-Only Project Brief Generator.
    STRICT RULE:
    - Only verified Confirmed requirements appear as confirmed project facts.
    - Unclear requirements are labelled 'To be clarified.'
    - Missing requirements are labelled 'To be confirmed.'
    """
    cfg = load_checklists_config()["project_types"][project_type]
    project_type_label = cfg["label"]

    confirmed = [f for f in findings if f.status == "confirmed"]
    unclear = [f for f in findings if f.status == "unclear"]
    missing = [f for f in findings if f.status == "missing"]

    section_buckets: Dict[str, List[str]] = {title: [] for _, title in _SECTION_ORDER}

    # 1. Project Overview
    confirmed_purpose = [f for f in confirmed if f.category == "purpose" or _category_to_section(f) == "Project Overview"]
    for f in confirmed_purpose:
        section_buckets["Project Overview"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Project Overview":
            section_buckets["Project Overview"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Project Overview":
            section_buckets["Project Overview"].append(f"{f.title} — To be confirmed.")

    # 2. Project Type
    section_buckets["Project Type"].append(f"{project_type_label} — {project_type_reason}")

    # 3. Confirmed Scope (Confirmed only for confirmed statements; unclear/missing explicitly tagged)
    for f in confirmed:
        target = _category_to_section(f)
        if target in {"Confirmed Scope", "Project Overview"}:
            if target == "Confirmed Scope":
                section_buckets["Confirmed Scope"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Confirmed Scope":
            section_buckets["Confirmed Scope"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Confirmed Scope":
            section_buckets["Confirmed Scope"].append(f"{f.title} — To be confirmed.")

    # 4. Confirmed Deliverables
    confirmed_delivs = [d for d in deliverables if d.group == "confirmed"]
    unresolved_delivs = [d for d in deliverables if d.group == "unresolved"]
    for d in confirmed_delivs:
        section_buckets["Confirmed Deliverables"].append(f"{d.name} — {d.description}")
    for d in unresolved_delivs:
        tag = "To be clarified." if "clarified" in d.description.lower() else "To be confirmed."
        section_buckets["Confirmed Deliverables"].append(f"{d.name} — {tag}")

    # 5. Features
    for f in confirmed:
        if _category_to_section(f) == "Features":
            section_buckets["Features"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Features":
            section_buckets["Features"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Features":
            section_buckets["Features"].append(f"{f.title} — To be confirmed.")

    # 6. Design Direction
    for f in confirmed:
        if _category_to_section(f) == "Design Direction":
            section_buckets["Design Direction"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Design Direction":
            section_buckets["Design Direction"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Design Direction":
            section_buckets["Design Direction"].append(f"{f.title} — To be confirmed.")

    # 7. Timeline
    for f in confirmed:
        if _category_to_section(f) == "Timeline":
            section_buckets["Timeline"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Timeline":
            section_buckets["Timeline"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Timeline":
            section_buckets["Timeline"].append(f"{f.title} — To be confirmed.")

    # 8. Responsibilities
    for f in confirmed:
        if _category_to_section(f) == "Responsibilities":
            section_buckets["Responsibilities"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Responsibilities":
            section_buckets["Responsibilities"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Responsibilities":
            section_buckets["Responsibilities"].append(f"{f.title} — To be confirmed.")

    # 9. Open Decisions
    for f in unclear:
        if _category_to_section(f) == "Open Decisions":
            section_buckets["Open Decisions"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Open Decisions":
            section_buckets["Open Decisions"].append(f"{f.title} — To be confirmed.")
    # Also ensure every remaining unclear/missing item is surfaced in Open Decisions if not listed elsewhere
    if not section_buckets["Open Decisions"]:
        for f in unclear:
            section_buckets["Open Decisions"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
        for f in missing:
            section_buckets["Open Decisions"].append(f"{f.title} — To be confirmed.")

    # 10. Acceptance Criteria
    for f in confirmed:
        if _category_to_section(f) == "Acceptance Criteria":
            section_buckets["Acceptance Criteria"].append(f"{f.title} (Evidence: \"{f.source_phrase}\")")
    for f in unclear:
        if _category_to_section(f) == "Acceptance Criteria":
            section_buckets["Acceptance Criteria"].append(f"{f.title} (\"{f.source_phrase}\") — To be clarified.")
    for f in missing:
        if f.brief_section == "Acceptance Criteria":
            section_buckets["Acceptance Criteria"].append(f"{f.title} — To be confirmed.")

    sections: List[BriefSection] = []
    for key, title in _SECTION_ORDER:
        items = section_buckets[title]
        if key == "project_type":
            status_tag = "confirmed_only"
            summary = items[0]
        elif not items:
            if key in {"confirmed_scope", "confirmed_deliverables"}:
                items = ["No confirmed items verified yet — clarify open questions before committing scope."]
                status_tag = "to_be_confirmed"
            elif key in {"design_direction", "timeline"}:
                items = ["To be clarified."]
                status_tag = "to_be_clarified"
            else:
                items = ["To be confirmed."]
                status_tag = "to_be_confirmed"
            summary = items[0]
        else:
            has_confirmed = any("Evidence:" in it or ("To be clarified" not in it and "To be confirmed" not in it) for it in items)
            has_unclear = any("To be clarified." in it for it in items)
            has_missing = any("To be confirmed." in it for it in items)
            if has_confirmed and not has_unclear and not has_missing:
                status_tag = "confirmed_only"
            elif has_unclear and not has_confirmed and not has_missing:
                status_tag = "to_be_clarified"
            elif has_missing and not has_confirmed and not has_unclear:
                status_tag = "to_be_confirmed"
            else:
                status_tag = "mixed"
            summary = f"{len(items)} item(s) documented."

        sections.append(
            BriefSection(
                key=key,
                title=title,
                items=items,
                summary=summary,
                status_tag=status_tag,
                user_edited=False,
            )
        )

    return ProjectBrief(
        banner="DRAFT — REVIEW BEFORE SHARING",
        project_type_label=project_type_label,
        sections=sections,
    )


def build_deliverables_checklist(
    project_type: ProjectType,
    findings: List[FindingItem],
    proposed_deliverables_by_finding: Dict[str, Optional[str]],
    optional_suggestions: List[str],
) -> List[DeliverableItem]:
    """
    Build structured deliverables separated cleanly into:
    - confirmed
    - unresolved
    - optional_suggestion (never presented as confirmed commitment)
    """
    deliverables: List[DeliverableItem] = []
    seen_names: set[str] = set()
    idx = 1

    # Confirmed deliverables from verified Confirmed findings
    for f in findings:
        if f.status != "confirmed":
            continue
        if f.category not in {"purpose", "scope", "feature", "deliverable", "integration"}:
            continue
        name = proposed_deliverables_by_finding.get(f.id) or f.title
        if name.lower() in seen_names:
            continue
        seen_names.add(name.lower())
        deliverables.append(
            DeliverableItem(
                id=f"del-{idx}",
                name=name,
                description=f"Confirmed from verified client phrase: \"{f.source_phrase}\"",
                group="confirmed",
                status="confirmed",
                source_finding_id=f.id,
                completed=False,
                notes="",
                user_edited=False,
            )
        )
        idx += 1

    # Unresolved deliverables from Unclear findings or high-impact Missing decisions
    for f in findings:
        if f.status == "unclear":
            name = proposed_deliverables_by_finding.get(f.id) or f.title
            if name.lower() in seen_names:
                continue
            seen_names.add(name.lower())
            deliverables.append(
                DeliverableItem(
                    id=f"del-{idx}",
                    name=name,
                    description=f"To be clarified — based on \"{f.source_phrase}\".",
                    group="unresolved",
                    status="unresolved",
                    source_finding_id=f.id,
                    completed=False,
                    notes="",
                    user_edited=False,
                )
            )
            idx += 1
        elif f.status == "missing" and f.priority == "HIGH" and f.brief_section in {"Confirmed Scope", "Features", "Acceptance Criteria"}:
            if f.title.lower() in seen_names:
                continue
            seen_names.add(f.title.lower())
            deliverables.append(
                DeliverableItem(
                    id=f"del-{idx}",
                    name=f.title,
                    description="To be confirmed — not specified in the original request.",
                    group="unresolved",
                    status="unresolved",
                    source_finding_id=f.id,
                    completed=False,
                    notes="",
                    user_edited=False,
                )
            )
            idx += 1

    # Optional suggestions (explicitly separated and never treated as confirmed)
    default_optional_by_type = {
        "website": [
            ("Post-launch analytics & SEO check", "Optional suggestion: connect basic analytics and search indexing verification."),
            ("Ongoing maintenance handover guide", "Optional suggestion: short training guide for future content updates."),
        ],
        "ecommerce": [
            ("Sandbox test-checkout verification checklist", "Optional suggestion: end-to-end test payment script before launch."),
            ("Order notification email templates", "Optional suggestion: branded order confirmation and shipping updates."),
        ],
        "mobile_app": [
            ("App Store & Play Store submission assets", "Optional suggestion: store screenshots, privacy label, and release build prep."),
            ("Crash & performance monitoring setup", "Optional suggestion: lightweight error tracking after release."),
        ],
        "general_software": [
            ("CSV / backup export utility", "Optional suggestion: simple data export and backup documentation."),
            ("Team onboarding quick-start guide", "Optional suggestion: short usage walkthrough for staff."),
        ],
    }

    for opt_title in optional_suggestions:
        clean = opt_title.strip()
        if clean and clean.lower() not in seen_names:
            seen_names.add(clean.lower())
            deliverables.append(
                DeliverableItem(
                    id=f"del-{idx}",
                    name=clean,
                    description="Optional AI suggestion — requires explicit client approval before inclusion.",
                    group="optional_suggestion",
                    status="optional",
                    source_finding_id=None,
                    completed=False,
                    notes="",
                    user_edited=False,
                )
            )
            idx += 1

    for opt_name, opt_desc in default_optional_by_type[project_type]:
        if opt_name.lower() not in seen_names:
            seen_names.add(opt_name.lower())
            deliverables.append(
                DeliverableItem(
                    id=f"del-{idx}",
                    name=opt_name,
                    description=opt_desc,
                    group="optional_suggestion",
                    status="optional",
                    source_finding_id=None,
                    completed=False,
                    notes="",
                    user_edited=False,
                )
            )
            idx += 1

    return deliverables


def _format_question_answer_text(q: ClarificationQuestion) -> Optional[str]:
    """Return strictly user-selected / custom answer text, or None if unanswered/not decided."""
    if q.answer_status != "answered":
        return None
    parts: List[str] = [opt.strip() for opt in q.selected_options if opt.strip()]
    if q.custom_answer.strip():
        parts.append(f"Other: {q.custom_answer.strip()}")
    if not parts:
        return None
    return ", ".join(parts)


def compose_final_brief(payload: FinalBriefRequest) -> FinalBriefResponse:
    """
    Generate the updated structured Final Project Brief combining:
    - Original verified Confirmed findings
    - Explicitly selected or custom answers saved by the user
    Never promotes unselected options; keeps unanswered or 'Not decided yet' items as 'To be confirmed'.
    Omits Payment Requirements when not applicable to the project.
    """
    confirmed = [f for f in payload.findings if f.status == "confirmed"]
    questions = payload.questions

    # Determine whether Payment Requirements is relevant to this project
    has_payment_question = any(q.brief_category == "payment_requirements" for q in questions)
    has_payment_finding = any(
        "payment" in f.title.lower() or "payment" in f.source_phrase.lower() or "fee" in f.title.lower()
        for f in confirmed
    )
    payment_answers = [
        q for q in questions if q.brief_category == "payment_requirements" and q.answer_status == "answered"
    ]
    fee_selected = any(
        any("fee" in opt.lower() for opt in q.selected_options) or "fee" in q.custom_answer.lower()
        for q in questions
        if q.answer_status == "answered"
    )
    include_payment = (
        payload.project_type == "ecommerce"
        or payload.domain_context in {"restaurant", "rental_marketplace", "tutor_marketplace"}
        or has_payment_question
        or has_payment_finding
        or len(payment_answers) > 0
        or fee_selected
    )

    section_defs: List[tuple[str, str]] = [
        ("project_overview", "Project Overview"),
        ("project_objective", "Project Objective"),
        ("target_users", "Target Users"),
        ("supported_platforms", "Supported Platforms"),
        ("user_roles", "User Roles"),
        ("functional_requirements", "Functional Requirements"),
        ("authentication_requirements", "Authentication Requirements"),
        ("design_preferences", "Design Preferences"),
    ]
    if include_payment:
        section_defs.append(("payment_requirements", "Payment Requirements"))
    section_defs.extend(
        [
            ("technical_requirements", "Technical Requirements"),
            ("deliverables", "Deliverables"),
            ("project_timeline", "Project Timeline"),
            ("remaining_questions", "Remaining Questions"),
        ]
    )

    buckets: Dict[str, List[str]] = {key: [] for key, _ in section_defs}

    # 1. Project Overview
    buckets["project_overview"].append(f"Project Type: {payload.project_type_label}")
    buckets["project_overview"].append(f"Original Client Request: \"{payload.request_text}\"")
    if payload.project_type_reason:
        buckets["project_overview"].append(f"Classification Basis: {payload.project_type_reason}")

    # Map confirmed findings into structured sections
    for f in confirmed:
        line = f"{f.title} (Confirmed from request: \"{f.source_phrase}\")"
        slot = f.checklist_slot_id or ""
        if f.category == "purpose" or slot in {"website_purpose", "main_purpose"}:
            buckets["project_objective"].append(line)
        elif slot == "target_users" or "target users" in f.title.lower():
            buckets["target_users"].append(line)
        elif slot == "platforms" or any(p in f.source_phrase.lower() for p in ["android", "ios", "web app"]):
            buckets["supported_platforms"].append(line)
        elif slot == "user_roles":
            buckets["user_roles"].append(line)
        elif slot == "login_and_authentication" or "login" in f.source_phrase.lower() or "auth" in f.source_phrase.lower():
            buckets["authentication_requirements"].append(line)
        elif f.category == "design" or slot == "design_references":
            buckets["design_preferences"].append(line)
        elif include_payment and ("payment" in f.title.lower() or "payment" in f.source_phrase.lower()):
            buckets["payment_requirements"].append(line)
        elif f.category == "timeline" or slot == "deadline":
            buckets["project_timeline"].append(line)
        elif f.category == "constraint" or slot in {"required_technologies", "backend_requirements", "hosting", "domain"}:
            buckets["technical_requirements"].append(line)
        else:
            buckets["functional_requirements"].append(line)

    # Map answered and unanswered questions cleanly without assuming unselected items
    category_to_key = {
        "objective": "project_objective",
        "target_users": "target_users",
        "platforms": "supported_platforms",
        "user_roles": "user_roles",
        "functional_requirements": "functional_requirements",
        "authentication": "authentication_requirements",
        "design_preferences": "design_preferences",
        "payment_requirements": "payment_requirements",
        "technical_requirements": "technical_requirements",
        "deliverables": "deliverables",
        "timeline": "project_timeline",
    }

    remaining_lines: List[str] = []
    answered_count = 0

    for q in questions:
        target_key = category_to_key.get(q.brief_category, "functional_requirements")
        if target_key not in buckets:
            target_key = "functional_requirements"

        ans_text = _format_question_answer_text(q)
        if ans_text:
            answered_count += 1
            origin_note = f" [Clarifies: \"{q.source_evidence_phrase}\"]" if q.source_evidence_phrase else ""
            buckets[target_key].append(f"{q.related_topic}: {ans_text}{origin_note}")
        else:
            status_note = "Not decided yet — To be confirmed" if q.answer_status == "not_decided" else "To be confirmed"
            buckets[target_key].append(f"{q.related_topic}: {status_note}")
            remaining_lines.append(f"[{q.priority}] {q.related_topic}: {q.question} ({status_note})")

    # Deliverables section & updated DeliverableItems
    updated_deliverables: List[DeliverableItem] = []
    seen_deliv_names: set[str] = set()
    answered_by_finding = {q.finding_id: _format_question_answer_text(q) for q in questions}

    for d in payload.deliverables:
        if d.group == "optional_suggestion":
            updated_deliverables.append(d)
            continue
        ans = answered_by_finding.get(d.source_finding_id or "")
        if ans and not d.user_edited:
            updated_deliverables.append(
                DeliverableItem(
                    id=d.id,
                    name=d.name,
                    description=f"Clarified by user: {ans}",
                    group="confirmed",
                    status="confirmed",
                    source_finding_id=d.source_finding_id,
                    completed=d.completed,
                    notes=d.notes,
                    user_edited=False,
                )
            )
        else:
            updated_deliverables.append(d)

    for d in updated_deliverables:
        if d.group == "confirmed" and d.name.lower() not in seen_deliv_names:
            seen_deliv_names.add(d.name.lower())
            buckets["deliverables"].append(f"{d.name} — {d.description}")
        elif d.group == "unresolved" and d.name.lower() not in seen_deliv_names:
            seen_deliv_names.add(d.name.lower())
            buckets["deliverables"].append(f"{d.name} — To be confirmed")

    if remaining_lines:
        buckets["remaining_questions"].extend(remaining_lines)
    else:
        buckets["remaining_questions"].append("All identified clarification questions have been answered.")

    sections: List[BriefSection] = []
    for key, title in section_defs:
        items = buckets[key]
        if not items:
            items = ["To be confirmed"]
            status_tag = "to_be_confirmed"
            summary = "To be confirmed"
        elif key == "project_overview":
            status_tag = "confirmed_only"
            summary = f"{len(items)} item(s) documented."
        elif key == "remaining_questions":
            status_tag = "confirmed_only" if not remaining_lines else "to_be_confirmed"
            summary = f"{len(remaining_lines)} open question(s) remaining."
        else:
            has_open = any("To be confirmed" in it for it in items)
            has_settled = any("To be confirmed" not in it for it in items)
            if has_settled and not has_open:
                status_tag = "confirmed_only"
            elif has_open and not has_settled:
                status_tag = "to_be_confirmed"
            else:
                status_tag = "mixed"
            summary = f"{len(items)} item(s) documented."

        sections.append(
            BriefSection(
                key=key,
                title=title,
                items=items,
                summary=summary,
                status_tag=status_tag,
                user_edited=False,
            )
        )

    return FinalBriefResponse(
        brief=ProjectBrief(
            banner="DRAFT — REVIEW BEFORE SHARING",
            project_type_label=payload.project_type_label,
            sections=sections,
        ),
        deliverables=updated_deliverables,
        summary={
            "total_requirements": len(payload.findings),
            "confirmed_requirements": len(confirmed),
            "answered_questions": answered_count,
            "remaining_questions": len(remaining_lines),
        },
    )
