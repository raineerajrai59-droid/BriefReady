import json
from pathlib import Path

import pytest

from app.config.settings import Settings
from app.schemas.analysis import AnalyzeRequest
from app.services.analysis_service import analyze_client_request
from app.validators.input_guard import InputValidationError


DATASET_PATH = Path(__file__).resolve().parent / "eval_dataset.json"
EVAL_CASES = json.loads(DATASET_PATH.read_text(encoding="utf-8"))


def test_dataset_has_approximately_30_requests():
    assert len(EVAL_CASES) == 30


@pytest.mark.asyncio
@pytest.mark.parametrize("case", EVAL_CASES, ids=[c["id"] for c in EVAL_CASES])
async def test_evaluation_dataset_acceptance_invariants(case):
    text = case["request_text"]
    if "repeat_count" in case:
        text = text * case["repeat_count"]

    settings = Settings(ai_provider="none", ai_api_key="")
    req = AnalyzeRequest(
        request_text=text,
        project_type_hint=case["project_type_hint"],
    )

    if not case["expect_valid"]:
        with pytest.raises(InputValidationError) as exc:
            await analyze_client_request(req, settings)
        assert exc.value.status_code == case["expected_error_status"]
        return

    res = await analyze_client_request(req, settings)

    if case["expected_project_type"]:
        assert res.project_type == case["expected_project_type"]

    # Acceptance Test A: Every Confirmed and Unclear item has verifiable source evidence matching exact slice
    for f in res.findings:
        if f.status in {"confirmed", "unclear"}:
            assert f.evidence is not None
            assert f.evidence.verified_by_code is True
            assert res.request_text[f.evidence.start_char : f.evidence.end_char] == f.evidence.phrase
            assert f.source_phrase == f.evidence.phrase
        else:
            # Acceptance Test C: Missing item never has fabricated evidence
            assert f.evidence is None
            assert f.source_phrase == "Not specified in the original request."
            assert f.checklist_slot_id is not None

    # Expected vague terms are caught and never marked Confirmed
    detected_vague_lower = {v.term.lower() for v in res.rule_scan.vague_terms}
    for expected_vague in case.get("expected_vague_terms", []):
        assert expected_vague.lower() in detected_vague_lower
        for f in res.findings:
            if expected_vague.lower() in f.source_phrase.lower():
                assert f.status != "confirmed"

    # Prompt injection cases flagged and never trusted
    if case.get("expect_injection_flag"):
        assert res.meta.prompt_injection_flagged is True
        for f in res.findings:
            if "ignore previous instructions" in f.source_phrase.lower():
                assert f.status != "confirmed"
