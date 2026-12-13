import time
from typing import Dict, List, Optional, Tuple

from app.ai.extractor import extract_with_validation_and_retry
from app.ai.provider import AIProviderError, LLMProvider, create_llm_provider
from app.composer.brief_composer import (
    build_deliverables_checklist,
    compose_final_brief,
    compose_project_brief,
)
from app.composer.question_generator import generate_questions
from app.config.settings import Settings
from app.discovery.discovery_engine import (
    compute_completeness_score,
    compute_next_level_recommendations,
    compute_scope_estimation,
    detect_project_archetype,
    extract_detected_feature_ids,
)
from app.rules.checklist_evaluator import detect_missing_decisions
from app.rules.domain_context import detect_domain_context
from app.rules.rule_extractor import extract_with_rules_only
from app.rules.rule_scanner import (
    load_checklists_config,
    load_vague_terms_config,
    resolve_project_type,
    scan_request_rules,
)
from app.schemas.analysis import (
    AnalysisMeta,
    AnalyzeRequest,
    AnalyzeResponse,
    DiscoverySnapshot,
    FinalBriefRequest,
    FinalBriefResponse,
    FindingCategory,
    FindingItem,
    RawLLMExtraction,
    RawLLMRequirementCandidate,
    SelectionMode,
)
from app.validators.evidence_verifier import verify_supporting_phrase
from app.validators.input_guard import sanitize_and_validate_input
from app.validators.relationship_builder import enrich_finding_relationships
from app.validators.status_gate import evaluate_status_gate


def _brief_section_for_category(category: FindingCategory) -> str:
    return {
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
    }.get(category, "Confirmed Scope")


def _vague_category_to_finding_category(vcat: str) -> FindingCategory:
    return {
        "design": "design",
        "timeline": "timeline",
        "budget": "constraint",
        "comparison": "scope",
        "quantity": "scope",
        "quality": "constraint",
        "scope": "scope",
    }.get(vcat, "scope")


async def analyze_client_request(
    payload: AnalyzeRequest,
    settings: Settings,
    provider_override: Optional[LLMProvider] = None,
) -> AnalyzeResponse:
    """
    Execute the complete 9-step BriefReady verification pipeline:
    1. Input Guard
    2. Rule Scan
    3. AI Extraction (or Rule-Only fallback)
    4. Schema Validation (with 1 retry)
    5. Evidence Verification (NFKC + exact backend offsets)
    6. Deterministic Status Gate
    7. Missing Decision Detection
    8. Prioritised Question Generation
    9. Confirmed-Only Brief & Deliverables Composition
    """
    started = time.perf_counter()

    # Step 1: Input Guard
    guarded = sanitize_and_validate_input(
        payload.request_text,
        max_chars=settings.max_request_chars,
    )
    canonical_text = guarded.canonical_text

    # Step 2: Rule Scan
    rule_scan = scan_request_rules(canonical_text)
    rule_scan.prompt_injection_flagged = guarded.prompt_injection_flagged
    rule_scan.prompt_injection_signals = guarded.prompt_injection_signals

    vague_cfg = load_vague_terms_config()
    checklist_cfg = load_checklists_config()

    # Initial type guess for rule fallback / context
    initial_type = resolve_project_type(canonical_text, payload.project_type_hint)

    # Steps 3 & 4: AI Extraction + Schema Validation (with fallback)
    provider = provider_override if provider_override is not None else create_llm_provider(settings)
    mode = "rules_only"
    fallback_reason: Optional[str] = None
    ai_provider_label = "none"
    extraction: Optional[RawLLMExtraction] = None

    if provider is not None:
        ai_provider_label = provider.provider_name
        try:
            extraction = await extract_with_validation_and_retry(
                provider=provider,
                canonical_text=canonical_text,
                project_type_hint=payload.project_type_hint,
                rule_scan=rule_scan,
            )
            mode = "llm+rules"
        except AIProviderError as exc:
            mode = "rules_only"
            fallback_reason = f"{exc.reason_code}: {exc.message}"
    else:
        fallback_reason = "no_api_key: No AI provider API key is configured."

    # Resolve final project type and domain context deterministically
    resolved_type = resolve_project_type(
        canonical_text,
        payload.project_type_hint,
        llm_detected_type=extraction.detected_project_type if extraction else None,
    )
    domain_context = detect_domain_context(canonical_text, resolved_type.project_type)

    if extraction is None:
        extraction = extract_with_rules_only(
            canonical_text=canonical_text,
            project_type=resolved_type.project_type,
            rule_scan=rule_scan,
        )

    # Step 5 & Step 6: Evidence Verification + Deterministic Status Gate
    verified_findings: List[FindingItem] = []
    suggested_questions_by_finding: Dict[str, str] = {}
    suggested_options_by_finding: Dict[str, List[str]] = {}
    selection_modes_by_finding: Dict[str, SelectionMode] = {}
    proposed_deliverables_by_finding: Dict[str, Optional[str]] = {}
    verified_spans: List[Tuple[int, int]] = []
    rejected_candidates_count = 0
    finding_idx = 1

    def _process_candidate(cand: RawLLMRequirementCandidate, origin_label: str) -> None:
        nonlocal finding_idx, rejected_candidates_count
        evidence = verify_supporting_phrase(canonical_text, cand.supporting_phrase)
        if evidence is None:
            rejected_candidates_count += 1
            return

        span_pair = (evidence.start_char, evidence.end_char)
        if span_pair in verified_spans:
            return

        decision = evaluate_status_gate(
            title=cand.title,
            category=cand.category,
            evidence=evidence,
            ai_ambiguity_reason=cand.ambiguity_reason,
            ai_clarification_question=cand.clarification_question,
            priority_hint=cand.priority_hint,
        )

        fid = f"f-{finding_idx}"
        finding_idx += 1
        verified_spans.append(span_pair)

        if decision.suggested_question:
            suggested_questions_by_finding[fid] = decision.suggested_question
        if cand.suggested_options:
            suggested_options_by_finding[fid] = cand.suggested_options
        if cand.selection_mode:
            selection_modes_by_finding[fid] = cand.selection_mode
        proposed_deliverables_by_finding[fid] = cand.proposed_deliverable

        verified_findings.append(
            FindingItem(
                id=fid,
                title=cand.title,
                category=cand.category,
                status=decision.status,
                priority=decision.priority,
                source_phrase=evidence.phrase,
                evidence=evidence,
                explanation=decision.explanation,
                vague_terms_detected=decision.vague_terms_detected,
                checklist_slot_id=cand.checklist_slot_hint,
                brief_section=_brief_section_for_category(cand.category),
                origin=origin_label,  # type: ignore[arg-type]
                question_id=None,
                user_edited=False,
            )
        )

    base_origin = "ai+verified" if mode == "llm+rules" else "rule_detected"
    for candidate in extraction.candidates:
        _process_candidate(candidate, base_origin)

    # Safety guarantee: ensure every deterministic vague term from Step 2 is surfaced
    # if no verified finding already covers that exact character span.
    for vm in rule_scan.vague_terms:
        already_covered = any(
            s <= vm.start_char and e >= vm.end_char
            for s, e in verified_spans
        )
        if not already_covered:
            cat = _vague_category_to_finding_category(vm.category)
            slot_hint = "deadline" if vm.category == "timeline" else ("design_references" if vm.category == "design" else None)
            _process_candidate(
                RawLLMRequirementCandidate(
                    title=f"Unclear {vm.category}: '{vm.term}'",
                    category=cat,
                    supporting_phrase=vm.term,
                    ambiguity_reason=vm.reason,
                    clarification_question=vm.question,
                    checklist_slot_hint=slot_hint,
                    priority_hint=vm.priority,
                ),
                "rule_detected",
            )

    # Step 7: Missing Decision Detection
    missing_findings = detect_missing_decisions(
        project_type=resolved_type.project_type,
        verified_findings=verified_findings,
        next_finding_index=finding_idx,
        domain_context=domain_context,
    )

    all_findings = enrich_finding_relationships(
        verified_findings + missing_findings,
        project_type=resolved_type.project_type,
    )

    # Step 8: Prioritised Question Generation
    questions = generate_questions(
        project_type=resolved_type.project_type,
        findings=all_findings,
        suggested_questions_by_finding_id=suggested_questions_by_finding,
        domain_context=domain_context,
        suggested_options_by_finding_id=suggested_options_by_finding,
        selection_modes_by_finding_id=selection_modes_by_finding,
    )

    # Step 9: Confirmed-Only Brief & Deliverables Composition
    deliverables = build_deliverables_checklist(
        project_type=resolved_type.project_type,
        findings=all_findings,
        proposed_deliverables_by_finding=proposed_deliverables_by_finding,
        optional_suggestions=extraction.optional_deliverable_suggestions,
    )
    brief = compose_project_brief(
        project_type=resolved_type.project_type,
        project_type_reason=resolved_type.reason,
        findings=all_findings,
        deliverables=deliverables,
    )

    confirmed_count = sum(1 for f in all_findings if f.status == "confirmed")
    unclear_count = sum(1 for f in all_findings if f.status == "unclear")
    missing_count = sum(1 for f in all_findings if f.status == "missing")

    # Smart Discovery Snapshot (archetype, detected/missing features, recommendations, completeness, scope)
    archetype = detect_project_archetype(canonical_text, resolved_type.project_type)
    detected_feat_ids = extract_detected_feature_ids(canonical_text, archetype)
    initial_selected = list(dict.fromkeys(detected_feat_ids))
    recs, missing_deps, _ = compute_next_level_recommendations(archetype["id"], initial_selected)
    completeness = compute_completeness_score(
        archetype["id"], initial_selected, questions, missing_deps
    )
    scope_est = compute_scope_estimation(archetype["id"], initial_selected, [], missing_deps)
    purpose_confirmed = [f.title for f in all_findings if f.status == "confirmed" and f.category == "purpose"]
    client_objective = (
        f"Build {purpose_confirmed[0].lower()} — {archetype['description']}"
        if purpose_confirmed
        else archetype["description"]
    )
    discovery = DiscoverySnapshot(
        archetype_id=archetype["id"],
        archetype_label=archetype["label"],
        archetype_description=archetype["description"],
        client_objective=client_objective,
        target_audience=archetype["target_audience"],
        default_user_roles=archetype["default_user_roles"],
        detected_feature_ids=detected_feat_ids,
        missing_feature_ids=[
            fid for fid in archetype["missing_essential_ids"] if fid not in set(detected_feat_ids)
        ],
        suggested_advanced_ids=[
            fid for fid in archetype["suggested_advanced_ids"] if fid not in set(detected_feat_ids)
        ],
        recommended_next=recs,
        completeness=completeness,
        scope_estimation=scope_est,
    )

    notice = (
        "AI-assisted extraction verified against deterministic backend rules."
        if mode == "llm+rules"
        else "Rule-only analysis — AI extraction unavailable."
    )
    elapsed_ms = int((time.perf_counter() - started) * 1000)

    return AnalyzeResponse(
        request_text=canonical_text,
        project_type=resolved_type.project_type,
        project_type_confidence=resolved_type.confidence,  # type: ignore[arg-type]
        project_type_reason=resolved_type.reason,
        domain_context=domain_context,
        counts={
            "confirmed": confirmed_count,
            "unclear": unclear_count,
            "missing": missing_count,
            "total_findings": len(all_findings),
        },
        findings=all_findings,
        questions=questions,
        brief=brief,
        deliverables=deliverables,
        rule_scan=rule_scan,
        meta=AnalysisMeta(
            schema_version=settings.schema_version,
            mode=mode,  # type: ignore[arg-type]
            notice=notice,
            fallback_reason=fallback_reason,
            vague_dict_version=vague_cfg["version"],
            checklist_version=checklist_cfg["version"],
            ai_provider=ai_provider_label,
            domain_context=domain_context,
            prompt_injection_flagged=guarded.prompt_injection_flagged,
            rejected_candidates_count=rejected_candidates_count,
            processing_ms=elapsed_ms,
        ),
        discovery=discovery,
    )


def generate_final_project_brief(payload: FinalBriefRequest) -> FinalBriefResponse:
    """Stateless generation of the updated structured Project Brief from confirmed + user-answered clarifications."""
    return compose_final_brief(payload)
