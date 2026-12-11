import json
from typing import Optional

from pydantic import ValidationError

from app.ai.provider import AIProviderError, LLMProvider
from app.schemas.analysis import ProjectTypeHint, RawLLMExtraction, RuleScanSummary


async def extract_with_validation_and_retry(
    provider: LLMProvider,
    canonical_text: str,
    project_type_hint: ProjectTypeHint,
    rule_scan: RuleScanSummary,
) -> RawLLMExtraction:
    """
    Step 3 & Step 4: Call LLM provider and validate structured JSON with Pydantic.
    Allows exactly one controlled retry if JSON parsing or Pydantic validation fails.
    """
    last_error: Optional[str] = None
    for attempt in range(2):
        raw_text = await provider.extract_raw_json(
            canonical_text=canonical_text,
            project_type_hint=project_type_hint,
            rule_scan=rule_scan,
            retry_error=last_error if attempt == 1 else None,
        )
        try:
            parsed = json.loads(raw_text)
            return RawLLMExtraction.model_validate(parsed)
        except (json.JSONDecodeError, ValidationError, TypeError) as exc:
            last_error = str(exc)[:250]
            if attempt == 1:
                raise AIProviderError(
                    "schema_validation_failed",
                    "AI output did not match the required structured schema after retry.",
                ) from exc

    raise AIProviderError("schema_validation_failed", "AI extraction failed.")
