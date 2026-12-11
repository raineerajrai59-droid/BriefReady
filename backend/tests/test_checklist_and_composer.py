import pytest

from app.config.settings import Settings
from app.schemas.analysis import AnalyzeRequest
from app.services.analysis_service import analyze_client_request


@pytest.mark.asyncio
async def test_missing_checklist_questions_and_confirmed_only_brief():
    settings = Settings(ai_provider="none", ai_api_key="")
    res = await analyze_client_request(
        AnalyzeRequest(request_text="Build a modern website for my restaurant quickly."),
        settings,
    )

    assert res.project_type == "website"
    assert res.meta.mode == "rules_only"
    assert res.meta.notice == "Rule-only analysis — AI extraction unavailable."

    confirmed = [f for f in res.findings if f.status == "confirmed"]
    unclear = [f for f in res.findings if f.status == "unclear"]
    missing = [f for f in res.findings if f.status == "missing"]

    assert len(confirmed) >= 1
    assert any("restaurant" in f.source_phrase.lower() for f in confirmed)
    assert any(f.source_phrase.lower() == "modern" for f in unclear)
    assert any(f.source_phrase.lower() == "quickly" for f in unclear)
    assert len(missing) >= 6

    for m in missing:
        assert m.source_phrase == "Not specified in the original request."
        assert m.evidence is None

    # Every Unclear and Missing finding has a corresponding question
    unresolved_ids = {f.id for f in unclear + missing}
    question_finding_ids = {q.finding_id for q in res.questions}
    assert unresolved_ids == question_finding_ids

    # Priority ordering: HIGH comes before MEDIUM comes before LOW
    rank = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
    priorities = [rank[q.priority] for q in res.questions]
    assert priorities == sorted(priorities)

    # Brief has all 10 required sections and DRAFT banner
    assert res.brief.banner == "DRAFT — REVIEW BEFORE SHARING"
    assert len(res.brief.sections) == 10
    section_titles = [s.title for s in res.brief.sections]
    assert section_titles == [
        "Project Overview",
        "Project Type",
        "Confirmed Scope",
        "Confirmed Deliverables",
        "Features",
        "Design Direction",
        "Timeline",
        "Responsibilities",
        "Open Decisions",
        "Acceptance Criteria",
    ]

    # Unclear and missing items inside brief must never be stated as confirmed facts
    timeline_sec = next(s for s in res.brief.sections if s.key == "timeline")
    assert any("To be clarified." in item for item in timeline_sec.items)

    # Optional deliverables never appear in confirmed deliverables
    assert all(d.status == "optional" for d in res.deliverables if d.group == "optional_suggestion")
