import re
from dataclasses import dataclass
from typing import List, Optional

from app.rules.rule_scanner import load_vague_terms_config, _find_whole_matches
from app.schemas.analysis import EvidenceSpan, FindingCategory, FindingStatus, PriorityLevel, VagueMatch


_CONCRETE_DATE_OR_DURATION_RE = re.compile(
    r"(\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|"
    r"\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|"
    r"sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b|"
    r"\b\d+\s+(?:days?|weeks?|months?)\b|\bQ[1-4]\b)",
    re.IGNORECASE,
)

_CONCRETE_DESIGN_REF_RE = re.compile(
    r"(https?://|figma|wireframe|mockup|#[0-9a-fA-F]{3,6}\b|brand\s+guidelines|style\s+guide)",
    re.IGNORECASE,
)

_PRIORITY_RANK = {"HIGH": 3, "MEDIUM": 2, "LOW": 1}


@dataclass
class GateDecision:
    status: FindingStatus
    priority: PriorityLevel
    explanation: str
    vague_terms_detected: List[str]
    suggested_question: Optional[str]


def _pick_higher_priority(a: PriorityLevel, b: PriorityLevel) -> PriorityLevel:
    return a if _PRIORITY_RANK[a] >= _PRIORITY_RANK[b] else b


def evaluate_status_gate(
    title: str,
    category: FindingCategory,
    evidence: EvidenceSpan,
    ai_ambiguity_reason: Optional[str] = None,
    ai_clarification_question: Optional[str] = None,
    priority_hint: Optional[PriorityLevel] = None,
) -> GateDecision:
    """
    Step 6: Deterministic Status Gate.
    Assigns 'confirmed' vs 'unclear' strictly via backend rules.
    LLM status opinions are never trusted or accepted.
    """
    phrase = evidence.phrase
    vague_cfg = load_vague_terms_config()

    matched_vague: List[VagueMatch] = []
    sorted_terms = sorted(vague_cfg["terms"], key=lambda t: len(t["term"]), reverse=True)
    occupied: List[tuple[int, int]] = []
    for item in sorted_terms:
        for s, e in _find_whole_matches(phrase, item["term"]):
            if any(not (e <= os or s >= oe) for os, oe in occupied):
                continue
            occupied.append((s, e))
            matched_vague.append(
                VagueMatch(
                    term=phrase[s:e],
                    category=item["category"],
                    priority=item["priority"],
                    start_char=s,
                    end_char=e,
                    reason=item["reason"],
                    question=item["question"],
                )
            )

    default_priority: PriorityLevel = priority_hint or (
        "HIGH" if category in {"scope", "timeline", "purpose", "acceptance"} else "MEDIUM"
    )

    if matched_vague:
        top = sorted(matched_vague, key=lambda v: _PRIORITY_RANK[v.priority], reverse=True)[0]
        terms_list = [v.term for v in matched_vague]
        terms_display = ", ".join(f"'{t}'" for t in terms_list)
        return GateDecision(
            status="unclear",
            priority=_pick_higher_priority(top.priority, default_priority),
            explanation=(
                f"Marked Unclear because the verified phrase \"{phrase}\" contains subjective or "
                f"unresolved wording ({terms_display}): {top.reason}"
            ),
            vague_terms_detected=terms_list,
            suggested_question=ai_clarification_question or top.question,
        )

    if category == "timeline" and not _CONCRETE_DATE_OR_DURATION_RE.search(phrase):
        return GateDecision(
            status="unclear",
            priority="HIGH",
            explanation=(
                f"Marked Unclear because the timeline phrase \"{phrase}\" does not provide a "
                "specific calendar date or measurable duration."
            ),
            vague_terms_detected=[],
            suggested_question=ai_clarification_question or "What is your expected delivery date?",
        )

    if category == "design" and not _CONCRETE_DESIGN_REF_RE.search(phrase):
        return GateDecision(
            status="unclear",
            priority="MEDIUM",
            explanation=(
                f"Marked Unclear because the design requirement \"{phrase}\" has no concrete visual "
                "reference, URL, wireframe, or brand specification."
            ),
            vague_terms_detected=[],
            suggested_question=(
                ai_clarification_question
                or "Can you share two or three websites or designs that match your preferred style?"
            ),
        )

    # Check if title itself signals ambiguity via comparison or missing metric even on short phrase
    if ai_ambiguity_reason and category in {"constraint", "decision"}:
        return GateDecision(
            status="unclear",
            priority=default_priority,
            explanation=(
                f"Marked Unclear: the phrase \"{phrase}\" leaves open specific decision criteria. "
                f"{ai_ambiguity_reason.strip()}"
            ),
            vague_terms_detected=[],
            suggested_question=ai_clarification_question
            or f"Could you specify the exact requirements for {title.lower()}?",
        )

    return GateDecision(
        status="confirmed",
        priority=default_priority,
        explanation=(
            f"Confirmed via exact backend-verified phrase \"{phrase}\" "
            f"(chars {evidence.start_char}–{evidence.end_char}) with no unresolved vague terms."
        ),
        vague_terms_detected=[],
        suggested_question=None,
    )
