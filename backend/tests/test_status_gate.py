from app.schemas.analysis import EvidenceSpan
from app.validators.status_gate import evaluate_status_gate


def test_vague_phrase_is_always_unclear():
    ev = EvidenceSpan(phrase="modern", start_char=8, end_char=14, verified_by_code=True)
    decision = evaluate_status_gate(
        title="Modern design",
        category="design",
        evidence=ev,
    )
    assert decision.status == "unclear"
    assert "modern" in [v.lower() for v in decision.vague_terms_detected]
    assert decision.suggested_question is not None


def test_compound_phrase_with_vague_word_cannot_be_confirmed():
    ev = EvidenceSpan(phrase="clean design", start_char=69, end_char=81, verified_by_code=True)
    decision = evaluate_status_gate(
        title="Store visual design",
        category="design",
        evidence=ev,
    )
    assert decision.status == "unclear"


def test_unambiguous_verified_phrase_is_confirmed():
    ev = EvidenceSpan(phrase="website for my restaurant", start_char=15, end_char=40, verified_by_code=True)
    decision = evaluate_status_gate(
        title="Restaurant website",
        category="purpose",
        evidence=ev,
    )
    assert decision.status == "confirmed"
    assert decision.vague_terms_detected == []


def test_concrete_timeline_is_confirmed_but_vague_timeline_is_unclear():
    concrete = EvidenceSpan(phrase="by 2026-12-20", start_char=0, end_char=13, verified_by_code=True)
    assert evaluate_status_gate("Launch date", "timeline", concrete).status == "confirmed"

    vague = EvidenceSpan(phrase="next month maybe", start_char=0, end_char=16, verified_by_code=True)
    assert evaluate_status_gate("Launch date", "timeline", vague).status == "unclear"
