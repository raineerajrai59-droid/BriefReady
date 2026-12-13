from typing import Dict, List, Optional

from app.schemas.analysis import FindingItem, ProjectType


# Deterministic dependency edges keyed by checklist_slot_id
_SLOT_DEPENDENCIES: Dict[str, List[str]] = {
    "supported_payment_methods": ["payment_gateway"],
    "payment_method": ["booking_flow"],
    "shipping": ["payment_gateway", "product_catalogue_size"],
    "taxes": ["payment_gateway"],
    "product_pages": ["product_catalogue_size", "product_data_provider"],
    "product_data_provider": ["product_catalogue_size"],
    "admin_dashboard": ["user_roles", "login_auth", "required_features", "core_features"],
    "user_roles": ["target_users", "login_auth"],
    "customer_accounts": ["login_auth"],
    "login_auth": ["target_users", "platform"],
    "notifications": ["login_auth", "core_features", "required_features"],
    "backend_requirements": ["platform", "core_features"],
    "database_requirements": ["backend_requirements", "core_features"],
    "third_party_integrations": ["backend_requirements", "payment_gateway"],
    "integrations": ["core_functionality", "required_technologies"],
    "deployment_environment": ["required_technologies", "backend_requirements"],
    "security_requirements": ["user_roles", "login_auth", "deployment_environment"],
    "images_assets": ["content_provider", "design_references"],
    "hosting": ["domain", "required_features"],
    "maintenance": ["hosting", "acceptance_criteria"],
    "acceptance_criteria": ["deadline"],
    "delivery_options": ["online_ordering", "payment_methods", "payment_gateway"],
    "order_tracking": ["online_ordering", "delivery_options"],
    "cancellation_policy": ["booking_flow", "payment_method"],
    "location_tracking": ["platform", "booking_flow"],
    "availability_management": ["booking_flow"],
}

# Preferred parent hierarchy keyed by checklist_slot_id
_SLOT_PARENT: Dict[str, str] = {
    "supported_payment_methods": "payment_gateway",
    "payment_methods": "online_ordering",
    "delivery_options": "online_ordering",
    "order_tracking": "delivery_options",
    "product_pages": "product_catalogue_size",
    "shipping": "payment_gateway",
    "taxes": "payment_gateway",
    "user_roles": "target_users",
    "customer_accounts": "login_auth",
    "database_requirements": "backend_requirements",
    "images_assets": "design_references",
    "maintenance": "hosting",
    "cancellation_policy": "booking_flow",
}


def enrich_finding_relationships(
    findings: List[FindingItem],
    project_type: ProjectType,
) -> List[FindingItem]:
    """
    Deterministically compute parent-child hierarchy, requirement dependencies,
    bidirectional related links, and truthful traceability origin/reasoning.
    Never invents fake evidence spans or artificial nodes.
    """
    if not findings:
        return findings

    # Identify primary anchor finding (first purpose or first confirmed scope/feature item)
    root_finding: Optional[FindingItem] = next(
        (f for f in findings if f.category == "purpose" and f.status == "confirmed"),
        None,
    )
    if root_finding is None:
        root_finding = next((f for f in findings if f.status == "confirmed"), None)
    if root_finding is None:
        root_finding = findings[0]

    slot_to_id: Dict[str, str] = {}
    category_to_ids: Dict[str, List[str]] = {}
    for f in findings:
        if f.checklist_slot_id and f.checklist_slot_id not in slot_to_id:
            slot_to_id[f.checklist_slot_id] = f.id
        category_to_ids.setdefault(f.category, []).append(f.id)

    deadline_id = next((f.id for f in findings if f.category == "timeline" or f.checklist_slot_id == "deadline"), None)
    design_id = next((f.id for f in findings if f.category == "design" or f.checklist_slot_id == "design_references"), None)
    feature_ids = [f.id for f in findings if f.category in {"feature", "scope", "deliverable", "integration"}]

    # First pass: compute parent_id, depends_on, source_type, reasoning
    for f in findings:
        slot = f.checklist_slot_id or ""

        # Truthful source classification
        if f.origin == "checklist_gap" or f.evidence is None:
            f.source_type = "checklist_inference"
            f.reasoning = (
                f"Inferred from the {project_type.replace('_', ' ').title()} decision checklist "
                f"({f.checklist_slot_id or f.title}) because no explicit information was found "
                "in the original client request."
            )
        elif f.origin == "rule_detected" and f.status == "unclear":
            f.source_type = "rule_detected"
            f.reasoning = (
                f"Flagged by deterministic vague-term / ambiguity rules matching exact phrase "
                f"\"{f.source_phrase}\" at characters {f.evidence.start_char}–{f.evidence.end_char}."
            )
        elif f.origin == "ai+verified":
            f.source_type = "explicit_evidence"
            f.reasoning = (
                f"AI extracted candidate and backend verified exact contiguous phrase "
                f"\"{f.source_phrase}\" at characters {f.evidence.start_char}–{f.evidence.end_char}."
            )
        else:
            f.source_type = "explicit_evidence"
            f.reasoning = (
                f"Verified directly from exact phrase \"{f.source_phrase}\" "
                f"at characters {f.evidence.start_char}–{f.evidence.end_char}."
            )

        # Parent-child assignment
        if f.id == root_finding.id:
            f.parent_id = None
        else:
            preferred_parent_slot = _SLOT_PARENT.get(slot)
            preferred_parent_id = slot_to_id.get(preferred_parent_slot) if preferred_parent_slot else None
            if preferred_parent_id and preferred_parent_id != f.id:
                f.parent_id = preferred_parent_id
            else:
                f.parent_id = root_finding.id

        # Dependencies assignment (real checklist dependencies present in current findings)
        deps: List[str] = []
        for dep_slot in _SLOT_DEPENDENCIES.get(slot, []):
            dep_id = slot_to_id.get(dep_slot)
            if dep_id and dep_id != f.id and dep_id not in deps:
                deps.append(dep_id)

        # Link design-affected & timeline-affected scope items truthfully
        if f.id != root_finding.id:
            if f.category == "acceptance" and deadline_id and deadline_id != f.id and deadline_id not in deps:
                deps.append(deadline_id)
            if slot == "content_provider" and design_id and design_id != f.id and design_id not in deps:
                deps.append(design_id)
            if f.status == "confirmed" and f.category in {"feature", "integration"} and root_finding.id not in deps:
                deps.append(root_finding.id)
            if not deps and f.status == "missing" and feature_ids and f.id not in feature_ids:
                first_feat = feature_ids[0]
                if first_feat != f.id and f.checklist_slot_id in {
                    "hosting",
                    "deployment_environment",
                    "acceptance_criteria",
                    "design_references",
                }:
                    deps.append(first_feat)

        f.depends_on = deps

    # Second pass: populate bidirectional related_finding_ids without duplicates
    related_map: Dict[str, List[str]] = {f.id: [] for f in findings}
    for f in findings:
        neighbors = []
        if f.parent_id:
            neighbors.append(f.parent_id)
        neighbors.extend(f.depends_on)
        for nb in neighbors:
            if nb in related_map and nb != f.id:
                if nb not in related_map[f.id]:
                    related_map[f.id].append(nb)
                if f.id not in related_map[nb]:
                    related_map[nb].append(f.id)

    for f in findings:
        f.related_finding_ids = related_map.get(f.id, [])

    return findings
