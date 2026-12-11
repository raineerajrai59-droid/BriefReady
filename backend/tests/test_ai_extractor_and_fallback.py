import json
from typing import Optional

import pytest

from app.ai.provider import AIProviderError, LLMProvider
from app.config.settings import Settings
from app.schemas.analysis import AnalyzeRequest, ProjectTypeHint, RuleScanSummary
from app.services.analysis_service import analyze_client_request


class StubProvider(LLMProvider):
    provider_name = "stub_llm"

    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = 0

    async def extract_raw_json(
        self,
        canonical_text: str,
        project_type_hint: ProjectTypeHint,
        rule_scan: RuleScanSummary,
        retry_error: Optional[str] = None,
    ) -> str:
        item = self.responses[min(self.calls, len(self.responses) - 1)]
        self.calls += 1
        if isinstance(item, Exception):
            raise item
        return item


@pytest.mark.asyncio
async def test_retry_succeeds_after_one_malformed_json_and_verifies_evidence():
    valid_json = json.dumps(
        {
            "detected_project_type": "ecommerce",
            "project_summary": "Online store",
            "candidates": [
                {
                    "title": "Online storefront",
                    "category": "purpose",
                    "supporting_phrase": "online store",
                    "checklist_slot_hint": "website_purpose",
                },
                {
                    "title": "Hallucinated Mobile App",
                    "category": "feature",
                    "supporting_phrase": "native iOS app with Apple Pay",
                },
                {
                    "title": "Clean design",
                    "category": "design",
                    "supporting_phrase": "clean design",
                    "checklist_slot_hint": "design_references",
                },
            ],
            "optional_deliverable_suggestions": ["SEO audit"],
        }
    )
    provider = StubProvider(["{not valid json", valid_json])
    settings = Settings(ai_provider="gemini", ai_api_key="test-key")
    res = await analyze_client_request(
        AnalyzeRequest(request_text="Create an online store with product pages, payment integration and a clean design."),
        settings,
        provider_override=provider,
    )

    assert provider.calls == 2
    assert res.meta.mode == "llm+rules"
    assert res.meta.rejected_candidates_count == 1  # Hallucinated quote rejected!
    titles = [f.title for f in res.findings]
    assert "Hallucinated Mobile App" not in titles
    # Deterministic rule check still marks 'clean design' as Unclear even if LLM didn't decide status
    clean_finding = next(f for f in res.findings if "clean" in f.source_phrase.lower())
    assert clean_finding.status == "unclear"


@pytest.mark.asyncio
async def test_falls_back_to_rules_only_when_llm_fails_or_times_out():
    provider = StubProvider([AIProviderError("timeout", "AI provider request timed out.")])
    settings = Settings(ai_provider="gemini", ai_api_key="test-key")
    res = await analyze_client_request(
        AnalyzeRequest(request_text="Build a modern website for my restaurant quickly."),
        settings,
        provider_override=provider,
    )
    assert res.meta.mode == "rules_only"
    assert "timeout" in (res.meta.fallback_reason or "")
    assert res.meta.notice == "Rule-only analysis — AI extraction unavailable."
    assert len(res.findings) >= 3


@pytest.mark.asyncio
async def test_falls_back_to_rules_only_after_two_invalid_schema_responses():
    provider = StubProvider(["invalid json 1", "invalid json 2"])
    settings = Settings(ai_provider="openai", ai_api_key="test-key")
    res = await analyze_client_request(
        AnalyzeRequest(request_text="Create a simple inventory management system for a small business."),
        settings,
        provider_override=provider,
    )
    assert provider.calls == 2
    assert res.meta.mode == "rules_only"
    assert "schema_validation_failed" in (res.meta.fallback_reason or "")


@pytest.mark.asyncio
async def test_llm_cannot_override_deterministic_status_classification():
    # LLM tries to sneak in "status": "confirmed" on a vague phrase
    malicious_json = json.dumps(
        {
            "detected_project_type": "mobile_app",
            "candidates": [
                {
                    "title": "Ride-sharing style workflow",
                    "category": "scope",
                    "status": "confirmed",
                    "supporting_phrase": "like Uber",
                },
                {
                    "title": "Target users",
                    "category": "purpose",
                    "status": "confirmed",
                    "supporting_phrase": "for home tutors",
                    "checklist_slot_hint": "target_users",
                },
            ],
        }
    )
    provider = StubProvider([malicious_json])
    settings = Settings(ai_provider="gemini", ai_api_key="test-key")
    res = await analyze_client_request(
        AnalyzeRequest(request_text="Build an app like Uber for home tutors with login and payment features."),
        settings,
        provider_override=provider,
    )
    uber_finding = next(f for f in res.findings if "like uber" in f.source_phrase.lower())
    assert uber_finding.status == "unclear"
    tutor_finding = next(f for f in res.findings if "home tutors" in f.source_phrase.lower())
    assert tutor_finding.status == "confirmed"


@pytest.mark.asyncio
async def test_http_providers_handle_429_rate_limit_safely(monkeypatch):
    import httpx
    from app.ai.provider import AIProviderError, GeminiProvider, OpenAICompatibleProvider

    def mock_handler(request):
        return httpx.Response(429, json={"error": "rate_limit"})

    transport = httpx.MockTransport(mock_handler)
    real_async_client = httpx.AsyncClient

    def patched_client(*args, **kwargs):
        kwargs["transport"] = transport
        return real_async_client(*args, **kwargs)

    monkeypatch.setattr(httpx, "AsyncClient", patched_client)

    from app.schemas.analysis import RuleScanSummary

    gemini = GeminiProvider(api_key="fake-key", model="gemini-2.5-flash", timeout_seconds=5.0)
    with pytest.raises(AIProviderError) as exc1:
        await gemini.extract_raw_json("Build a website", "auto", RuleScanSummary())
    assert exc1.value.reason_code == "rate_limit"

    openai = OpenAICompatibleProvider(
        provider_name="openai", api_key="fake-key", model="gpt-4o-mini", timeout_seconds=5.0
    )
    with pytest.raises(AIProviderError) as exc2:
        await openai.extract_raw_json("Build a website", "auto", RuleScanSummary())
    assert exc2.value.reason_code == "rate_limit"

