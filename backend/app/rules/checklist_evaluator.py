from typing import Dict, List, Set

from app.rules.domain_context import DomainContextType, get_dynamic_domain_slots
from app.rules.rule_scanner import load_checklists_config, _find_whole_matches
from app.schemas.analysis import FindingItem, ProjectType


def get_merged_checklist(
    project_type: ProjectType,
    domain_context: DomainContextType,
) -> List[Dict[str, object]]:
    """
    Merge base checklist slots with dynamic domain-specific slots and filter
    generic slots that are superseded by domain-specific ones.
    """
    base_checklist = list(load_checklists_config()["project_types"][project_type]["checklist"])
    dynamic_slots = get_dynamic_domain_slots(domain_context)

    # For specialized domains, avoid showing redundant generic feature prompts
    superseded_ids: Set[str] = set()
    if domain_context == "restaurant":
        superseded_ids.add("required_features")
    elif domain_context == "rental_marketplace":
        superseded_ids.add("core_features")

    merged: List[Dict[str, object]] = [
        dict(slot) for slot in base_checklist if slot["slot_id"] not in superseded_ids
    ]
    existing_ids = {s["slot_id"] for s in merged}

    for dyn in dynamic_slots:
        if dyn.slot_id in existing_ids:
            continue
        merged.append(
            {
                "slot_id": dyn.slot_id,
                "label": dyn.label,
                "priority": dyn.priority,
                "brief_section": dyn.brief_section,
                "brief_category": dyn.brief_category,
                "why_needed": dyn.why_needed,
                "question": dyn.question,
                "selection_mode": dyn.selection_mode,
                "options": list(dyn.options),
                "allow_not_decided": dyn.allow_not_decided,
                "keywords": list(dyn.keywords),
            }
        )

    return merged


def detect_missing_decisions(
    project_type: ProjectType,
    verified_findings: List[FindingItem],
    next_finding_index: int,
    domain_context: DomainContextType = "general",
) -> List[FindingItem]:
    """
    Step 7: Missing Decision Detection.
    Evaluates the merged project + domain checklist against backend-verified findings.
    A Missing item never has fabricated supporting evidence.
    """
    cfg = load_checklists_config()["project_types"][project_type]
    project_label = cfg["label"]
    checklist = get_merged_checklist(project_type, domain_context)

    covered_slots: Set[str] = set()
    for f in verified_findings:
        if f.checklist_slot_id:
            covered_slots.add(f.checklist_slot_id)

        # Match confirmed verified phrases against slot keywords
        if f.status == "confirmed":
            phrase_lower = f.source_phrase.lower()
            for slot in checklist:
                for kw in slot.get("keywords", []):
                    if _find_whole_matches(phrase_lower, kw):
                        covered_slots.add(slot["slot_id"])
                        break

        # If an Unclear finding already directly asks about timeline or design direction,
        # map that slot as addressed-via-unclear so we don't generate duplicate questions.
        if f.status == "unclear":
            if f.category == "timeline":
                covered_slots.add("deadline")
            elif f.category == "design":
                covered_slots.add("design_references")

    missing_findings: List[FindingItem] = []
    idx = next_finding_index
    for slot in checklist:
        if slot["slot_id"] in covered_slots:
            continue

        why_needed = str(
            slot.get("why_needed")
            or f"Important {project_label} decision that affects project scope and implementation."
        )
        missing_findings.append(
            FindingItem(
                id=f"f-{idx}",
                title=str(slot["label"]),
                category="decision",
                status="missing",
                priority=slot["priority"],  # type: ignore[arg-type]
                source_phrase="Not specified in the original request.",
                evidence=None,
                explanation=(
                    f"Missing {project_label} decision: '{slot['label']}' is important for this "
                    f"project type and was not provided in the original request."
                ),
                why_needed=why_needed,
                vague_terms_detected=[],
                checklist_slot_id=str(slot["slot_id"]),
                brief_section=str(slot["brief_section"]),
                origin="checklist_gap",
                question_id=None,
                user_edited=False,
            )
        )
        idx += 1

    return missing_findings
