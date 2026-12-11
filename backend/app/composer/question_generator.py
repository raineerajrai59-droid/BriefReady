from typing import Dict, List, Optional

from app.rules.checklist_evaluator import get_merged_checklist
from app.rules.domain_context import (
    DomainContextType,
    get_domain_option_overrides,
    get_unclear_question_spec,
)
from app.schemas.analysis import ClarificationQuestion, FindingItem, ProjectType, SelectionMode


_PRIORITY_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}


def generate_questions(
    project_type: ProjectType,
    findings: List[FindingItem],
    suggested_questions_by_finding_id: Dict[str, str],
    domain_context: DomainContextType = "general",
    suggested_options_by_finding_id: Optional[Dict[str, List[str]]] = None,
    selection_modes_by_finding_id: Optional[Dict[str, SelectionMode]] = None,
) -> List[ClarificationQuestion]:
    """
    Step 8: Dynamic Option-Driven Clarification Questions.
    Every Unclear and Missing finding receives a polite, jargon-free question
    with domain-tailored selectable options, explanation, and answer tracking.
    """
    checklist = get_merged_checklist(project_type, domain_context)
    slot_map = {str(item["slot_id"]): item for item in checklist}
    domain_overrides = get_domain_option_overrides(domain_context)

    questions: List[ClarificationQuestion] = []
    q_idx = 1

    for finding in findings:
        if finding.status == "confirmed":
            continue

        qid = f"q-{q_idx}"
        q_idx += 1
        finding.question_id = qid

        if finding.status == "missing" and finding.checklist_slot_id and finding.checklist_slot_id in slot_map:
            slot = slot_map[finding.checklist_slot_id]
            override = domain_overrides.get(finding.checklist_slot_id, {})
            q_text = str(override.get("question") or slot.get("question"))
            why_needed = str(
                override.get("why_needed")
                or slot.get("why_needed")
                or finding.why_needed
                or finding.explanation
            )
            selection_mode: SelectionMode = override.get("selection_mode") or slot.get("selection_mode", "single")  # type: ignore[assignment]
            options = list(override.get("options") or slot.get("options", []))  # type: ignore[arg-type]
            allow_not_decided = bool(slot.get("allow_not_decided", True))
            brief_category = str(slot.get("brief_category") or "functional_requirements")
            source_evidence = None
        else:
            fallback_q = suggested_questions_by_finding_id.get(finding.id) or (
                f"Could you share more specific details about '{finding.source_phrase}'?"
            )
            primary_vague = finding.vague_terms_detected[0] if finding.vague_terms_detected else finding.source_phrase
            vague_cat = finding.category if finding.category in {"timeline", "design"} else "scope"
            if "like " in primary_vague.lower() or "similar to" in primary_vague.lower():
                vague_cat = "comparison"
            unclear_spec = get_unclear_question_spec(primary_vague, vague_cat, fallback_q)

            q_text = str(unclear_spec["question"])
            why_needed = str(unclear_spec["why_needed"])
            selection_mode = (
                selection_modes_by_finding_id.get(finding.id)
                if selection_modes_by_finding_id and finding.id in selection_modes_by_finding_id
                else unclear_spec["selection_mode"]  # type: ignore[assignment]
            )
            llm_opts = (
                suggested_options_by_finding_id.get(finding.id, [])
                if suggested_options_by_finding_id
                else []
            )
            options = llm_opts if len(llm_opts) >= 2 else list(unclear_spec["options"])  # type: ignore[arg-type]
            allow_not_decided = True
            brief_category = str(unclear_spec["brief_category"])
            source_evidence = finding.source_phrase
            if not finding.why_needed:
                finding.why_needed = why_needed

        questions.append(
            ClarificationQuestion(
                id=qid,
                finding_id=finding.id,
                priority=finding.priority,
                question=q_text,
                related_topic=finding.title,
                status_context=finding.status,  # "unclear" or "missing"
                why_needed=why_needed,
                selection_mode=selection_mode,
                options=options,
                allow_other=True,
                allow_not_decided=allow_not_decided,
                selected_options=[],
                custom_answer="",
                not_decided=False,
                answer_status="unanswered",
                brief_category=brief_category,
                source_evidence_phrase=source_evidence,
                user_edited=False,
            )
        )

    questions.sort(key=lambda q: (_PRIORITY_ORDER[q.priority], 0 if q.status_context == "unclear" else 1))
    return questions
