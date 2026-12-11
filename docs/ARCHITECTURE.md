# BriefReady Architecture

**Core Principle:** `AI PROPOSES. CODE VERIFIES. HUMANS DECIDE.`

BriefReady is a stateless client-request verification application developed by **Neeraj Rai**. It intentionally avoids databases, authentication, and server-side storage of client text.

## 1. Nine-Step Processing Pipeline

1. **Input Guard (`backend/app/validators/input_guard.py`)**
   - Normalises text using Unicode `NFKC`.
   - Strips unsafe control characters and bidirectional override characters.
   - Rejects empty requests (`400`) and requests over `MAX_REQUEST_CHARS` (`413`).
   - Detects prompt-injection phrases and flags them while isolating the entire client input inside passive `<client_request_data>` delimiters.

2. **Rule Scan (`backend/app/rules/rule_scanner.py`)**
   - Uses version-controlled `vague_terms.json` (`1.0.0`) to flag subjective, vague, and open-ended wording with exact offsets.
   - Detects calendar dates, durations, quantities, technologies, integrations, and explicit project features.
   - Resolves candidate project type (`website`, `ecommerce`, `mobile_app`, `general_software`) with `general_software` fallback when uncertain.

3. **AI Extraction (`backend/app/ai/provider.py`)**
   - Abstract `LLMProvider` interface with `GeminiProvider` and `OpenAICompatibleProvider` adapters over `httpx.AsyncClient`.
   - Configured solely via server-side environment variables (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `AI_TIMEOUT_SECONDS`).
   - Sends only the minimum canonical request text, with zero tools or external actions, and never asks the model to determine final `Confirmed` / `Unclear` / `Missing` status.

4. **Schema Validation (`backend/app/ai/extractor.py` & `backend/app/schemas/analysis.py`)**
   - Validates LLM JSON output with Pydantic v2 (`RawLLMExtraction`).
   - Allows one controlled retry with validation error context.
   - Activates **Rule-Only Fallback Mode** (`ExtractWithRulesOnly`) on missing API key, timeout, rate limit, network error, or repeated schema failure.

5. **Evidence Verification (`backend/app/validators/evidence_verifier.py`)**
   - Verifies that every candidate `supporting_phrase` exists as a contiguous span inside the canonical request using NFKC + case-insensitive character-index mapping.
   - Calculates `[start_char, end_char]` exclusively in backend Python code and discards LLM-supplied offsets or unverified quotes.

6. **Deterministic Status Gate (`backend/app/validators/status_gate.py`)**
   - Marks a verified span **Confirmed** only when it has an exact verified contiguous span, contains zero unresolved vague terms, and includes required objective criteria (for example, concrete dates for timelines or concrete references for design).
   - Marks ambiguous or subjective verified spans **Unclear**.

7. **Missing Decision Detection (`backend/app/rules/checklist_evaluator.py`)**
   - Compares verified findings against versioned `project_checklists.json` (`1.0.0`) across `website`, `ecommerce`, `mobile_app`, and `general_software`.
   - Uncovered checklist decisions become **Missing** (`"Not specified in the original request."`, `evidence: null`).

8. **Prioritised Clarification Questions (`backend/app/composer/question_generator.py`)**
   - Generates a short, polite, jargon-free question for every `Unclear` and `Missing` item, prioritised as `HIGH`, `MEDIUM`, or `LOW`.

9. **Confirmed-Only Brief & Deliverables Composition (`backend/app/composer/brief_composer.py`)**
   - Generates the 10-section brief under `"DRAFT — REVIEW BEFORE SHARING"`, keeping `Confirmed` items separate from `"To be clarified."` and `"To be confirmed."` items, and separating deliverables into `confirmed`, `unresolved`, and `optional_suggestion`.
