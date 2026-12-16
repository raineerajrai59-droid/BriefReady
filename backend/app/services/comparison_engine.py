import json
from typing import Any, Dict, List, Literal, Optional, Set, Tuple

from pydantic import BaseModel, ConfigDict, Field

from app.ai.provider import AIProviderError, LLMProvider, create_llm_provider
from app.config.settings import Settings
from app.discovery.discovery_engine import get_feature_map
from app.schemas.collaboration import (
    DependencyDiffItem,
    DeliverableDiffItem,
    RequirementDiffItem,
    ScopeCompareResponse,
    ScopeImpactAnalysis,
    TechnicalSpecDiff,
)


class _RawImpactNarrative(BaseModel):
    model_config = ConfigDict(extra="ignore")
    executive_summary: str = Field(..., min_length=10, max_length=1200)
    complexity_impact: str = Field(default="", max_length=400)


def _match_key(f: Dict[str, Any]) -> str:
    fid = str(f.get("id") or "").strip()
    slot = str(f.get("checklist_slot_id") or "").strip()
    title = str(f.get("title") or "").strip().lower()
    if slot:
        return f"slot:{slot}"
    if fid:
        return f"id:{fid}"
    return f"title:{title}"


def _format_req_content(f: Dict[str, Any]) -> str:
    status = str(f.get("status") or "").upper()
    prio = str(f.get("priority") or "MEDIUM")
    exp = str(f.get("explanation") or "").strip()
    src = str(f.get("source_phrase") or "").strip()
    parts = [f"[{status} · {prio}] {f.get('title', 'Requirement')}"]
    if exp:
        parts.append(exp)
    if src and src != "Not specified in the original request.":
        parts.append(f'Evidence: "{src}"')
    return " — ".join(parts)


def _index_findings(findings: List[Dict[str, Any]]) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, str]]:
    """Index findings robustly by ID first, falling back to checklist_slot_id/title."""
    by_id: Dict[str, Dict[str, Any]] = {}
    id_to_title: Dict[str, str] = {}
    for f in findings:
        fid = str(f.get("id") or "")
        if fid:
            by_id[fid] = f
            id_to_title[fid] = str(f.get("title") or fid)
    return by_id, id_to_title


def _build_deterministic_impact(
    *,
    added_reqs: List[RequirementDiffItem],
    removed_reqs: List[RequirementDiffItem],
    modified_reqs: List[RequirementDiffItem],
    changed_delivs: List[DeliverableDiffItem],
    changed_deps: List[DependencyDiffItem],
    spec_diff: TechnicalSpecDiff,
    base_snap: Dict[str, Any],
    target_snap: Dict[str, Any],
    reapproval_items: List[str],
) -> ScopeImpactAnalysis:
    total_changes = len(added_reqs) + len(removed_reqs) + len(modified_reqs)
    if total_changes == 0 and not changed_delivs and not spec_diff.added_features and not spec_diff.removed_features:
        impact_level: Literal["Minimal", "Moderate", "Significant", "Major"] = "Minimal"
    elif total_changes <= 2 and len(reapproval_items) == 0 and len(spec_diff.added_features) <= 1:
        impact_level = "Moderate"
    elif total_changes <= 5 and len(reapproval_items) <= 2:
        impact_level = "Significant"
    else:
        impact_level = "Major"

    scope_impact: List[str] = []
    if added_reqs:
        names = ", ".join(r.title for r in added_reqs[:3])
        extra = f" (+{len(added_reqs) - 3} more)" if len(added_reqs) > 3 else ""
        scope_impact.append(f"Added {len(added_reqs)} requirement(s): {names}{extra}.")
    if removed_reqs:
        names = ", ".join(r.title for r in removed_reqs[:3])
        scope_impact.append(f"Removed {len(removed_reqs)} requirement(s): {names}.")
    if modified_reqs:
        scope_impact.append(
            f"Modified {len(modified_reqs)} requirement(s) in wording, priority, classification, or dependencies."
        )
    if spec_diff.added_features:
        scope_impact.append(
            f"Added {len(spec_diff.added_features)} platform feature(s): {', '.join(spec_diff.added_features[:4])}."
        )
    if spec_diff.removed_features:
        scope_impact.append(
            f"Removed {len(spec_diff.removed_features)} platform feature(s): {', '.join(spec_diff.removed_features[:4])}."
        )
    if not scope_impact:
        scope_impact.append("No net changes in project scope between these two versions.")

    deliv_impacts: List[str] = []
    if changed_delivs:
        for d in changed_delivs[:6]:
            deliv_impacts.append(f"{d.name} ({d.change_type}): {d.explanation}")
    else:
        deliv_impacts.append("No deliverables were added, removed, or materially modified.")

    dep_impacts: List[str] = [f"{d.change_type.title()}: {d.description}" for d in changed_deps[:6]]
    if not dep_impacts:
        dep_impacts.append("No dependency graph edges changed between versions.")

    # Effort & Complexity (strictly approximate, only using stored snapshot estimates)
    comp_before = spec_diff.complexity_before or "Unknown"
    comp_after = spec_diff.complexity_after or "Unknown"
    if comp_before != comp_after and comp_before != "Unknown" and comp_after != "Unknown":
        complexity_impact = f"Complexity tier shifted from {comp_before} to {comp_after}."
    elif len(spec_diff.added_features) > len(spec_diff.removed_features):
        complexity_impact = f"Net feature growth (+{len(spec_diff.added_features) - len(spec_diff.removed_features)} feature(s)) adds integration and QA effort (complexity tier: {comp_after})."
    else:
        complexity_impact = f"Estimated complexity tier remains {comp_after}."

    base_scope = base_snap.get("scope_estimation") or {}
    target_scope = target_snap.get("scope_estimation") or {}
    days_before = base_scope.get("estimated_days_range")
    days_after = target_scope.get("estimated_days_range")
    cost_after = target_scope.get("indicative_estimate_usd")

    if days_before and days_after and days_before != days_after:
        effort_note = (
            f"Approximate effort estimate moved from '{days_before}' to '{days_after}'"
            + (f" ({cost_after})." if cost_after else " (approximate only — not a guaranteed commitment).")
        )
    elif days_after:
        effort_note = f"Current configurable estimate remains approximately '{days_after}' (approximate guidance only, contingent on final sign-off)."
    else:
        effort_note = "Insufficient estimation rules configured to quantify day-count impact; review changed features manually before revising deadlines."

    # Readiness delta
    r_before = base_snap.get("readiness_score")
    r_after = target_snap.get("readiness_score")
    r_delta = (int(r_after) - int(r_before)) if (r_before is not None and r_after is not None) else None

    # Executive summary sentence
    highlights: List[str] = []
    if spec_diff.added_features or added_reqs:
        first_item = (spec_diff.added_features or [r.title for r in added_reqs])[0]
        backend_hint = (
            " This introduces additional backend/integration work and may affect delivery timeline."
            if any(k in first_item.lower() for k in ["payment", "gateway", "auth", "tracking", "booking", "admin", "api"])
            else " Review corresponding deliverables and timeline impacts before publishing."
        )
        highlights.append(f"'{first_item}' has been added.{backend_hint}")
    if modified_reqs:
        highlights.append(f"{len(modified_reqs)} requirement(s) were refined or reclassified.")
    if removed_reqs:
        highlights.append(f"{len(removed_reqs)} requirement(s) were removed.")
    if reapproval_items:
        highlights.append(f"{len(reapproval_items)} previously client-approved requirement(s) changed and require re-approval.")

    exec_summary = " ".join(highlights) if highlights else "Both selected versions contain identical requirements, deliverables, and feature scope."

    return ScopeImpactAnalysis(
        impact_level=impact_level,
        summary_mode="rules_only",
        executive_summary=exec_summary,
        scope_impact=scope_impact,
        deliverable_impacts=deliv_impacts,
        complexity_impact=complexity_impact,
        dependency_impacts=dep_impacts,
        approximate_effort_note=effort_note,
        readiness_delta=r_delta,
        readiness_before=int(r_before) if r_before is not None else None,
        readiness_after=int(r_after) if r_after is not None else None,
        items_requiring_client_approval=reapproval_items,
    )


def _format_comparison_markdown(res: ScopeCompareResponse) -> str:
    lines = [
        f"# Scope Change & Version Comparison Report — {res.project_name}",
        "",
        f"- **Previous Version**: v{res.base_version_number} ({res.base_version_label})",
        f"- **Current Version**: v{res.target_version_number} ({res.target_version_label})",
        f"- **Impact Level**: {res.impact_analysis.impact_level} ({res.impact_analysis.summary_mode})",
        "",
        "## Executive Scope Impact Summary",
        res.impact_analysis.executive_summary,
        "",
        f"- **Complexity Impact**: {res.impact_analysis.complexity_impact}",
        f"- **Approximate Effort Guidance**: {res.impact_analysis.approximate_effort_note}",
        "",
        f"## Summary Counts (Added: {res.counts['added']} | Removed: {res.counts['removed']} | Modified: {res.counts['modified']} | Unchanged: {res.counts['unchanged']})",
        "",
    ]

    for heading, bucket in [
        ("Added Requirements", res.added_requirements),
        ("Removed Requirements", res.removed_requirements),
        ("Modified Requirements", res.modified_requirements),
    ]:
        lines.append(f"## {heading} ({len(bucket)})")
        if not bucket:
            lines.append("- None")
        else:
            for r in bucket:
                lines.append(f"- **{r.title}** (`{r.change_type.upper()}` · {r.category})")
                if r.original_content:
                    lines.append(f"  - Previous: {r.original_content}")
                if r.updated_content:
                    lines.append(f"  - Updated: {r.updated_content}")
                lines.append(f"  - Explanation: {r.explanation}")
                if r.related_deliverables:
                    lines.append(f"  - Affected Deliverables: {', '.join(r.related_deliverables)}")
                if r.dependencies_affected:
                    lines.append(f"  - Dependencies Affected: {', '.join(r.dependencies_affected)}")
        lines.append("")

    lines.append("## Affected Deliverables")
    if not res.changed_deliverables:
        lines.append("- None")
    else:
        for d in res.changed_deliverables:
            lines.append(f"- **{d.name}** ({d.change_type}): {d.explanation}")
    lines.append("")

    lines.append("## Dependency & Technical Specification Changes")
    for dep in res.changed_dependencies:
        lines.append(f"- [{dep.change_type.upper()}] {dep.description}")
    if res.technical_spec_diff.added_features:
        lines.append(f"- Added Features: {', '.join(res.technical_spec_diff.added_features)}")
    if res.technical_spec_diff.removed_features:
        lines.append(f"- Removed Features: {', '.join(res.technical_spec_diff.removed_features)}")
    if res.technical_spec_diff.added_stack_items:
        lines.append(f"- Added Stack Requirements: {', '.join(res.technical_spec_diff.added_stack_items)}")
    lines.append("")

    lines.append("## Items Requiring Client Approval")
    if not res.impact_analysis.items_requiring_client_approval:
        lines.append("- No previously approved requirements were invalidated; review newly added/modified items before sign-off.")
    else:
        for item in res.impact_analysis.items_requiring_client_approval:
            lines.append(f"- {item}")

    return "\n".join(lines)


async def compare_project_versions(
    *,
    project_id: str,
    project_name: str,
    base_num: int,
    base_label: str,
    base_snap: Dict[str, Any],
    target_num: int,
    target_label: str,
    target_snap: Dict[str, Any],
    settings: Settings,
    provider_override: Optional[LLMProvider] = None,
) -> ScopeCompareResponse:
    """
    Round 3 Improvement 3:
    Deterministic version diff engine identifying Added, Removed, Modified, Unchanged requirements,
    deliverables, dependency edges, and technical specifications, paired with optional AI impact
    narration (fallback safe).
    """
    base_analysis = base_snap.get("analysis") or {}
    target_analysis = target_snap.get("analysis") or {}
    base_findings: List[Dict[str, Any]] = list(base_analysis.get("findings", []))
    target_findings: List[Dict[str, Any]] = list(target_analysis.get("findings", []))

    _, base_id_titles = _index_findings(base_findings)
    _, target_id_titles = _index_findings(target_findings)

    # Index deliverables by source_finding_id & name
    base_delivs: List[Dict[str, Any]] = list(base_analysis.get("deliverables", []))
    target_delivs: List[Dict[str, Any]] = list(target_analysis.get("deliverables", []))
    deliv_by_finding: Dict[str, List[str]] = {}
    for d in base_delivs + target_delivs:
        sfid = str(d.get("source_finding_id") or "")
        dname = str(d.get("name") or "")
        if sfid and dname:
            deliv_by_finding.setdefault(sfid, [])
            if dname not in deliv_by_finding[sfid]:
                deliv_by_finding[sfid].append(dname)

    # Match findings cleanly: ID first, then slot, then title
    matched_target_indices: Set[int] = set()
    pairs: List[Tuple[Optional[Dict[str, Any]], Optional[Dict[str, Any]]]] = []

    target_by_id = {str(f.get("id")): (i, f) for i, f in enumerate(target_findings) if f.get("id")}
    target_by_slot = {
        str(f.get("checklist_slot_id")): (i, f)
        for i, f in enumerate(target_findings)
        if f.get("checklist_slot_id")
    }
    target_by_title = {
        str(f.get("title", "")).strip().lower(): (i, f)
        for i, f in enumerate(target_findings)
        if f.get("title")
    }

    for bf in base_findings:
        bf_id = str(bf.get("id") or "")
        bf_slot = str(bf.get("checklist_slot_id") or "")
        bf_title = str(bf.get("title") or "").strip().lower()

        hit = None
        if bf_id and bf_id in target_by_id and target_by_id[bf_id][0] not in matched_target_indices:
            hit = target_by_id[bf_id]
        elif bf_slot and bf_slot in target_by_slot and target_by_slot[bf_slot][0] not in matched_target_indices:
            hit = target_by_slot[bf_slot]
        elif bf_title and bf_title in target_by_title and target_by_title[bf_title][0] not in matched_target_indices:
            hit = target_by_title[bf_title]

        if hit is not None:
            matched_target_indices.add(hit[0])
            pairs.append((bf, hit[1]))
        else:
            pairs.append((bf, None))

    for i, tf in enumerate(target_findings):
        if i not in matched_target_indices:
            pairs.append((None, tf))

    added_reqs: List[RequirementDiffItem] = []
    removed_reqs: List[RequirementDiffItem] = []
    modified_reqs: List[RequirementDiffItem] = []
    unchanged_reqs: List[RequirementDiffItem] = []
    reapproval_items: List[str] = []

    for bf, tf in pairs:
        if bf is None and tf is not None:
            tid = str(tf.get("id") or "")
            deps_names = [target_id_titles.get(d, d) for d in tf.get("depends_on") or []]
            rel_dels = deliv_by_finding.get(tid, [])
            req_diff = RequirementDiffItem(
                key=_match_key(tf),
                requirement_id=tid,
                title=str(tf.get("title") or "New Requirement"),
                change_type="added",
                category=str(tf.get("category") or "scope"),
                original_content=None,
                updated_content=_format_req_content(tf),
                original_status=None,
                updated_status=str(tf.get("status") or ""),
                original_priority=None,
                updated_priority=str(tf.get("priority") or ""),
                original_collaboration_status=None,
                updated_collaboration_status=str(tf.get("collaboration_status") or "pending_review"),
                was_previously_approved=False,
                requires_client_reapproval=True,
                related_deliverables=rel_dels,
                dependencies_affected=deps_names,
                changed_fields=["added"],
                explanation=f"Added new {tf.get('status', '')} requirement '{tf.get('title')}' impacting {len(rel_dels)} deliverable(s).",
            )
            added_reqs.append(req_diff)
            reapproval_items.append(f"New requirement requires client review: {req_diff.title}")

        elif bf is not None and tf is None:
            bid = str(bf.get("id") or "")
            was_app = str(bf.get("collaboration_status") or "") == "approved"
            deps_names = [base_id_titles.get(d, d) for d in bf.get("depends_on") or []]
            rel_dels = deliv_by_finding.get(bid, [])
            req_diff = RequirementDiffItem(
                key=_match_key(bf),
                requirement_id=bid,
                title=str(bf.get("title") or "Removed Requirement"),
                change_type="removed",
                category=str(bf.get("category") or "scope"),
                original_content=_format_req_content(bf),
                updated_content=None,
                original_status=str(bf.get("status") or ""),
                updated_status=None,
                original_priority=str(bf.get("priority") or ""),
                updated_priority=None,
                original_collaboration_status=str(bf.get("collaboration_status") or "pending_review"),
                updated_collaboration_status=None,
                was_previously_approved=was_app,
                requires_client_reapproval=was_app,
                related_deliverables=rel_dels,
                dependencies_affected=deps_names,
                changed_fields=["removed"],
                explanation=(
                    f"Removed requirement '{bf.get('title')}'."
                    + (" Previously approved by client — confirm scope removal." if was_app else "")
                ),
            )
            removed_reqs.append(req_diff)
            if was_app:
                reapproval_items.append(f"Previously approved requirement was removed: {req_diff.title}")

        elif bf is not None and tf is not None:
            changed_fields: List[str] = []
            for fld in ("title", "status", "priority", "category", "explanation", "source_phrase"):
                if str(bf.get(fld) or "").strip() != str(tf.get(fld) or "").strip():
                    changed_fields.append(fld)

            b_deps = sorted(str(d) for d in (bf.get("depends_on") or []))
            t_deps = sorted(str(d) for d in (tf.get("depends_on") or []))
            if b_deps != t_deps:
                changed_fields.append("dependencies")

            b_collab = str(bf.get("collaboration_status") or "pending_review")
            t_collab = str(tf.get("collaboration_status") or "pending_review")
            if b_collab != t_collab:
                changed_fields.append("collaboration_status")

            was_app = b_collab == "approved"
            tid = str(tf.get("id") or bf.get("id") or "")
            rel_dels = list(dict.fromkeys(deliv_by_finding.get(str(bf.get("id") or ""), []) + deliv_by_finding.get(tid, [])))
            all_dep_names = list(
                dict.fromkeys(
                    [base_id_titles.get(d, d) for d in b_deps]
                    + [target_id_titles.get(d, d) for d in t_deps]
                )
            )

            material_fields = [c for c in changed_fields if c != "collaboration_status"]
            if changed_fields:
                needs_reapproval = was_app and len(material_fields) > 0
                desc_parts: List[str] = []
                if "status" in changed_fields:
                    desc_parts.append(f"classification {bf.get('status')} -> {tf.get('status')}")
                if "priority" in changed_fields:
                    desc_parts.append(f"priority {bf.get('priority')} -> {tf.get('priority')}")
                if "title" in changed_fields or "explanation" in changed_fields:
                    desc_parts.append("requirement details updated")
                if "dependencies" in changed_fields:
                    desc_parts.append("dependency links modified")
                if "collaboration_status" in changed_fields:
                    desc_parts.append(f"approval state {b_collab} -> {t_collab}")

                req_diff = RequirementDiffItem(
                    key=_match_key(tf),
                    requirement_id=tid,
                    title=str(tf.get("title") or bf.get("title") or ""),
                    change_type="modified",
                    category=str(tf.get("category") or "scope"),
                    original_content=_format_req_content(bf),
                    updated_content=_format_req_content(tf),
                    original_status=str(bf.get("status") or ""),
                    updated_status=str(tf.get("status") or ""),
                    original_priority=str(bf.get("priority") or ""),
                    updated_priority=str(tf.get("priority") or ""),
                    original_collaboration_status=b_collab,
                    updated_collaboration_status=t_collab,
                    was_previously_approved=was_app,
                    requires_client_reapproval=needs_reapproval,
                    related_deliverables=rel_dels,
                    dependencies_affected=all_dep_names,
                    changed_fields=changed_fields,
                    explanation=f"Updated ({', '.join(desc_parts)}).",
                )
                modified_reqs.append(req_diff)
                if needs_reapproval:
                    reapproval_items.append(f"Previously approved requirement modified: {req_diff.title}")
                elif t_collab in {"changes_requested", "rejected"}:
                    reapproval_items.append(f"Client feedback open ({t_collab.replace('_', ' ')}): {req_diff.title}")
            else:
                unchanged_reqs.append(
                    RequirementDiffItem(
                        key=_match_key(tf),
                        requirement_id=tid,
                        title=str(tf.get("title") or ""),
                        change_type="unchanged",
                        category=str(tf.get("category") or "scope"),
                        original_content=_format_req_content(bf),
                        updated_content=_format_req_content(tf),
                        original_status=str(bf.get("status") or ""),
                        updated_status=str(tf.get("status") or ""),
                        original_priority=str(bf.get("priority") or ""),
                        updated_priority=str(tf.get("priority") or ""),
                        original_collaboration_status=b_collab,
                        updated_collaboration_status=t_collab,
                        was_previously_approved=was_app,
                        requires_client_reapproval=False,
                        related_deliverables=rel_dels,
                        dependencies_affected=all_dep_names,
                        changed_fields=[],
                        explanation="Unchanged between selected versions.",
                    )
                )

    # Deliverables diff
    base_d_map = {str(d.get("name", "")).strip().lower(): d for d in base_delivs if d.get("name")}
    target_d_map = {str(d.get("name", "")).strip().lower(): d for d in target_delivs if d.get("name")}
    changed_delivs: List[DeliverableDiffItem] = []

    for key, td in target_d_map.items():
        if key not in base_d_map:
            changed_delivs.append(
                DeliverableDiffItem(
                    name=str(td.get("name")),
                    change_type="added",
                    updated_status=str(td.get("status")),
                    updated_description=str(td.get("description")),
                    explanation=f"Added deliverable ({td.get('status')}): {td.get('description')}",
                )
            )
        else:
            bd = base_d_map[key]
            if bd.get("status") != td.get("status") or bd.get("description") != td.get("description") or bool(bd.get("completed")) != bool(td.get("completed")):
                changed_delivs.append(
                    DeliverableDiffItem(
                        name=str(td.get("name")),
                        change_type="modified",
                        original_status=str(bd.get("status")),
                        updated_status=str(td.get("status")),
                        original_description=str(bd.get("description")),
                        updated_description=str(td.get("description")),
                        explanation=f"Status {bd.get('status')} -> {td.get('status')}; description or completion state updated.",
                    )
                )

    for key, bd in base_d_map.items():
        if key not in target_d_map:
            changed_delivs.append(
                DeliverableDiffItem(
                    name=str(bd.get("name")),
                    change_type="removed",
                    original_status=str(bd.get("status")),
                    original_description=str(bd.get("description")),
                    explanation=f"Removed deliverable originally classified as {bd.get('status')}.",
                )
            )

    # Dependency graph diff
    base_edges = {
        f"{base_id_titles.get(str(d), d)} -> {f.get('title')}"
        for f in base_findings
        for d in (f.get("depends_on") or [])
    }
    target_edges = {
        f"{target_id_titles.get(str(d), d)} -> {f.get('title')}"
        for f in target_findings
        for d in (f.get("depends_on") or [])
    }
    changed_deps: List[DependencyDiffItem] = [
        DependencyDiffItem(description=e, change_type="added") for e in sorted(target_edges - base_edges)
    ] + [
        DependencyDiffItem(description=e, change_type="removed") for e in sorted(base_edges - target_edges)
    ]

    # Technical Specifications & Features diff
    feat_map = get_feature_map()
    base_fids = list(base_snap.get("selected_feature_ids") or [])
    target_fids = list(target_snap.get("selected_feature_ids") or [])
    base_fset, target_fset = set(base_fids), set(target_fids)

    added_feat_names = [feat_map[fid]["name"] if fid in feat_map else fid for fid in target_fids if fid not in base_fset]
    removed_feat_names = [feat_map[fid]["name"] if fid in feat_map else fid for fid in base_fids if fid not in target_fset]

    base_customs = {c.get("name", "") for c in (base_snap.get("custom_features") or []) if c.get("name")}
    target_customs = {c.get("name", "") for c in (target_snap.get("custom_features") or []) if c.get("name")}

    base_scope = base_snap.get("scope_estimation") or {}
    target_scope = target_snap.get("scope_estimation") or {}

    base_stack = set(base_scope.get("suggested_tech_stack") or [])
    target_stack = set(target_scope.get("suggested_tech_stack") or [])
    base_integ = set(base_scope.get("third_party_integrations") or []) - {"None selected yet"}
    target_integ = set(target_scope.get("third_party_integrations") or []) - {"None selected yet"}
    base_sec = set(base_scope.get("security_requirements") or [])
    target_sec = set(target_scope.get("security_requirements") or [])

    spec_diff = TechnicalSpecDiff(
        added_features=added_feat_names,
        removed_features=removed_feat_names,
        added_custom_features=sorted(target_customs - base_customs),
        removed_custom_features=sorted(base_customs - target_customs),
        added_stack_items=sorted(target_stack - base_stack),
        removed_stack_items=sorted(base_stack - target_stack),
        added_integrations=sorted(target_integ - base_integ),
        removed_integrations=sorted(base_integ - target_integ),
        added_security=sorted(target_sec - base_sec),
        removed_security=sorted(base_sec - target_sec),
        complexity_before=base_scope.get("complexity_tier"),
        complexity_after=target_scope.get("complexity_tier"),
    )

    impact = _build_deterministic_impact(
        added_reqs=added_reqs,
        removed_reqs=removed_reqs,
        modified_reqs=modified_reqs,
        changed_delivs=changed_delivs,
        changed_deps=changed_deps,
        spec_diff=spec_diff,
        base_snap=base_snap,
        target_snap=target_snap,
        reapproval_items=reapproval_items,
    )

    # Optional AI narrative refinement from already-computed deterministic diffs
    provider = provider_override if provider_override is not None else create_llm_provider(settings)
    if provider is not None and (added_reqs or removed_reqs or modified_reqs or spec_diff.added_features or spec_diff.removed_features):
        sys_p = (
            "You are a technical scope advisor inside BriefReady. Summarize ONLY the provided deterministic diff into a clear "
            "2-3 sentence executive scope impact explanation and 1 concise complexity note for a freelancer and client. "
            "Do NOT invent costs, hours, or deadlines. Return JSON matching "
            '{"executive_summary": string, "complexity_impact": string}.'
        )
        usr_p = json.dumps(
            {
                "added_requirements": [r.title for r in added_reqs],
                "removed_requirements": [r.title for r in removed_reqs],
                "modified_requirements": [f"{r.title}: {r.explanation}" for r in modified_reqs],
                "added_features": spec_diff.added_features,
                "removed_features": spec_diff.removed_features,
                "changed_deliverables": [f"{d.name} ({d.change_type})" for d in changed_delivs],
                "complexity_before": spec_diff.complexity_before,
                "complexity_after": spec_diff.complexity_after,
                "reapproval_count": len(reapproval_items),
            }
        )
        try:
            raw_ai = await provider.complete_json(sys_p, usr_p)
            narrative = _RawImpactNarrative.model_validate(json.loads(raw_ai))
            impact.executive_summary = narrative.executive_summary.strip()
            if narrative.complexity_impact.strip():
                impact.complexity_impact = narrative.complexity_impact.strip()
            impact.summary_mode = "llm+rules"
        except (AIProviderError, ValueError, TypeError):
            pass

    resp = ScopeCompareResponse(
        project_id=project_id,
        project_name=project_name,
        base_version_number=base_num,
        base_version_label=base_label,
        target_version_number=target_num,
        target_version_label=target_label,
        counts={
            "added": len(added_reqs),
            "removed": len(removed_reqs),
            "modified": len(modified_reqs),
            "unchanged": len(unchanged_reqs),
            "changed_deliverables": len(changed_delivs),
            "changed_dependencies": len(changed_deps),
        },
        added_requirements=added_reqs,
        removed_requirements=removed_reqs,
        modified_requirements=modified_reqs,
        unchanged_requirements=unchanged_reqs,
        changed_deliverables=changed_delivs,
        changed_dependencies=changed_deps,
        technical_spec_diff=spec_diff,
        impact_analysis=impact,
        markdown_report="",
    )
    resp.markdown_report = _format_comparison_markdown(resp)
    return resp
