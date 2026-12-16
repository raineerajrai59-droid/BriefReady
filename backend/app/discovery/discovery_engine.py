import hashlib
import json
import math
import re
from functools import lru_cache
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

from app.schemas.analysis import (
    ArchetypeInfo,
    CompletenessBreakdownItem,
    CompletenessScore,
    CustomFeatureItem,
    FeatureCatalogItem,
    FeatureCatalogResponse,
    FeatureDependencyAlert,
    FeatureIncompatibilityAlert,
    FeatureRecommendationItem,
    FindingItem,
    ProjectType,
    ClarificationQuestion,
    RequirementReportRequest,
    RequirementReportResponse,
    BriefSection,
    ProjectBrief,
    ScopeEstimation,
)


_DISCOVERY_DIR = Path(__file__).resolve().parent


@lru_cache
def load_feature_library() -> dict:
    with open(_DISCOVERY_DIR / "feature_library.json", "r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache
def load_archetypes_config() -> dict:
    with open(_DISCOVERY_DIR / "archetypes.json", "r", encoding="utf-8") as f:
        return json.load(f)


def get_feature_map() -> Dict[str, dict]:
    return {f["id"]: f for f in load_feature_library()["features"]}


def get_archetype_map() -> Dict[str, dict]:
    return {a["id"]: a for a in load_archetypes_config()["archetypes"]}


# Keyword patterns mapping verbatim client text signals to library feature IDs
_FEATURE_TEXT_TRIGGERS: List[Tuple[str, List[str]]] = [
    ("fashion_ecommerce", []),
    ("ecommerce_website", ["e-commerce", "ecommerce", "online store", "online shop", "online shopping"]),
    ("portfolio_website", ["portfolio", "personal website", "resume website"]),
    ("business_website", ["business website", "company website", "corporate website"]),
    ("blog_website", ["blog", "articles"]),
    ("educational_website", ["learning platform", "e-learning", "online courses", "lms"]),
    ("booking_website", ["booking website", "appointment booking", "table booking", "table reservation"]),
    ("social_media_app", ["social media app", "social network", "social app"]),
    ("android_application", ["android"]),
    ("ios_application", ["ios", "iphone", "ipad"]),
    ("cross_platform_app", ["react native", "flutter", "cross-platform", "android and ios"]),
    ("progressive_web_app", ["pwa", "progressive web app"]),
    ("customer_application", ["customer app", "shopping app", "food delivery app", "mobile app", "an app"]),
    ("email_registration", ["login", "registration", "sign up", "signup", "authentication", "accounts"]),
    ("otp_verification", ["otp", "one-time password"]),
    ("google_login", ["google login", "google sign-in"]),
    ("product_listings", ["product pages", "product listing", "products", "catalog", "catalogue", "clothes", "clothing"]),
    ("product_variations", ["sizes", "colors", "variants", "clothes", "clothing", "apparel"]),
    ("shopping_cart", ["shopping cart", "cart", "add to cart"]),
    ("checkout", ["checkout"]),
    ("payment_gateway_integration", ["payment", "payments", "payment integration", "payment gateway", "stripe", "razorpay", "paypal"]),
    ("razorpay_integration", ["razorpay"]),
    ("stripe_integration", ["stripe"]),
    ("paypal_integration", ["paypal"]),
    ("upi_payments", ["upi"]),
    ("cod_payment", ["cash on delivery", "cod"]),
    ("order_management", ["order management", "manage orders"]),
    ("order_tracking", ["order tracking", "track order"]),
    ("inventory_management", ["inventory management", "stock management", "inventory"]),
    ("coupon_management", ["coupon", "coupons", "promo code"]),
    ("product_reviews", ["product reviews", "reviews", "ratings"]),
    ("admin_dashboard", ["admin dashboard", "admin panel"]),
    ("analytics_dashboard", ["analytics", "reporting", "reports"]),
    ("live_chat", ["live chat"]),
    ("whatsapp_integration", ["whatsapp"]),
    ("push_notifications", ["push notifications", "notifications"]),
    ("in_app_messaging", ["chat", "messaging"]),
    ("contact_forms", ["contact form", "enquiry form"]),
    ("food_ordering", ["food delivery", "food ordering", "online ordering", "deliver food"]),
    ("menu_management", ["menu"]),
    ("online_booking", ["online booking", "table booking", "reservation", "rent a driver", "ride booking"]),
    ("appointment_scheduling", ["appointment", "appointments"]),
    ("ride_booking", ["cab booking", "taxi", "ride booking", "like uber", "rent a driver"]),
    ("google_maps_integration", ["google maps", "map"]),
    ("location_services", ["gps", "live tracking", "location"]),
    ("video_lectures", ["video lectures", "recorded videos"]),
    ("live_classes", ["live classes"]),
    ("attendance_tracking", ["attendance"]),
    ("patient_registration", ["patient registration", "patients"]),
    ("medical_records", ["medical records", "emr"]),
    ("pharmacy_management", ["pharmacy"]),
    ("laboratory_management", ["laboratory", "lab reports"]),
    ("follow_system", ["follow", "followers"]),
    ("posts_feed", ["posts", "feed"]),
    ("comments_system", ["comments"]),
    ("likes_reactions", ["likes"]),
    ("stories", ["stories"]),
]


def detect_project_archetype(canonical_text: str, project_type: ProjectType) -> dict:
    """Select the richest matching project archetype based on verified request text and project type."""
    archetypes = load_archetypes_config()["archetypes"]
    lowered = canonical_text.lower()

    best_score = 0
    best_arch = None
    for arch in archetypes:
        score = 0
        for sig in arch.get("signals", []):
            if re.search(rf"\b{re.escape(sig)}\b", lowered):
                # Reward multi-word domain phrases strongly
                score += 3 + len(sig.split())
        if arch["id"] == "fashion_ecommerce" and any(
            w in lowered for w in ["clothes", "clothing", "fashion", "apparel", "garment", "dress"]
        ):
            score += 6
        if arch["id"] == "food_delivery" and ("food" in lowered and ("delivery" in lowered or "app" in lowered)):
            score += 6
        if arch["id"] == "hospital_management" and ("hospital" in lowered or "clinic" in lowered):
            score += 5
        if arch["id"] == "education_management" and ("student management" in lowered or "school management" in lowered):
            score += 6
        if arch["id"] == "rental_marketplace" and ("rent" in lowered and "driver" in lowered):
            score += 6
        if score > best_score:
            best_score = score
            best_arch = arch

    if best_arch is not None:
        return best_arch

    fallback_map = {
        "ecommerce": "ecommerce_website",
        "website": "business_website",
        "mobile_app": "rental_marketplace",
        "general_software": "custom_business_app",
    }
    arch_map = get_archetype_map()
    return arch_map[fallback_map[project_type]]


def extract_detected_feature_ids(canonical_text: str, archetype: dict) -> List[str]:
    """Identify features explicitly referenced in the original request text."""
    lowered = canonical_text.lower()
    feature_map = get_feature_map()
    detected: List[str] = []

    # Include top primary platform/archetype feature if explicitly requested
    for feat_id, phrases in _FEATURE_TEXT_TRIGGERS:
        if feat_id not in feature_map:
            continue
        for p in phrases:
            if re.search(rf"\b{re.escape(p)}\b", lowered):
                if feat_id not in detected:
                    detected.append(feat_id)
                break

    # Guarantee food_ordering / restaurant_listings context when food delivery mentioned
    if archetype["id"] == "food_delivery" and "food_ordering" not in detected:
        detected.insert(0, "food_ordering")
    if archetype["id"] == "fashion_ecommerce" and "ecommerce_website" not in detected:
        detected.insert(0, "ecommerce_website")
    if archetype["id"] == "portfolio_website" and "portfolio_website" not in detected:
        detected.insert(0, "portfolio_website")

    return detected


def build_catalog_response() -> FeatureCatalogResponse:
    lib = load_feature_library()
    archs = load_archetypes_config()["archetypes"]
    return FeatureCatalogResponse(
        version=lib["version"],
        categories=lib["categories"],
        features=[FeatureCatalogItem(**f) for f in lib["features"]],
        archetypes=[
            ArchetypeInfo(
                id=a["id"],
                label=a["label"],
                core_project_type=a["core_project_type"],
                domain_context=a["domain_context"],
                description=a["description"],
                core_feature_ids=a["core_feature_ids"],
                missing_essential_ids=a["missing_essential_ids"],
                suggested_advanced_ids=a["suggested_advanced_ids"],
                target_audience=a["target_audience"],
                default_user_roles=a["default_user_roles"],
                requires_payment=a["requires_payment"],
                requires_notifications=a["requires_notifications"],
            )
            for a in archs
        ],
    )


@lru_cache
def get_cached_catalog_json_and_etag() -> Tuple[bytes, str]:
    """Pre-serialize and cache FeatureCatalogResponse bytes and weak/strong ETag once per process."""
    payload = build_catalog_response().model_dump_json().encode("utf-8")
    etag = f'"{hashlib.sha256(payload).hexdigest()[:20]}"'
    return payload, etag


def warm_discovery_caches() -> None:
    """Eagerly warm catalog and archetype caches at startup to eliminate first-request latency."""
    load_feature_library()
    load_archetypes_config()
    get_cached_catalog_json_and_etag()


def compute_next_level_recommendations(
    archetype_id: str,
    selected_feature_ids: List[str],
    dismissed_feature_ids: Optional[List[str]] = None,
) -> Tuple[
    List[FeatureRecommendationItem],
    List[FeatureDependencyAlert],
    List[FeatureIncompatibilityAlert],
]:
    """
    Multi-level graph recommendation engine:
    - Traverses selected features across Level 1 (direct triggered), Level 2 (from selected Level 1),
      and archetype essentials/suggestions without auto-selecting them.
    - Checks missing dependencies and incompatible feature pairs deterministically.
    """
    feature_map = get_feature_map()
    arch = get_archetype_map().get(archetype_id) or get_archetype_map()["custom_business_app"]

    selected_set: Set[str] = set(selected_feature_ids)
    dismissed_set: Set[str] = set(dismissed_feature_ids or [])

    recs: List[FeatureRecommendationItem] = []
    seen_rec_ids: Set[str] = set()

    # 1. Contextual multi-level recommendations triggered by user's selected features
    for src_id in selected_feature_ids:
        src = feature_map.get(src_id)
        if not src:
            continue
        # Direct next-level recommendations from this selected feature
        for edge in src.get("recommended_next", []):
            target_id = edge["feature_id"]
            if target_id in selected_set or target_id in dismissed_set or target_id in seen_rec_ids:
                continue
            target = feature_map.get(target_id)
            if not target:
                continue
            # Check incompatibility against currently selected items
            if any(inc in selected_set for inc in target.get("incompatible_with", [])):
                continue
            seen_rec_ids.add(target_id)
            depth = 2 if src_id not in arch.get("core_feature_ids", []) else 1
            recs.append(
                FeatureRecommendationItem(
                    feature_id=target_id,
                    feature_name=target["name"],
                    category=target["category"],
                    priority=target["priority"],
                    level=target["level"],
                    depth=depth,
                    source_feature_id=src_id,
                    source_feature_name=src["name"],
                    reason=edge["reason"],
                    dependencies=target.get("dependencies", []),
                    complexity=target["complexity"],
                )
            )

    # 2. Archetype core & missing essentials not yet selected
    for ess_id in arch.get("core_feature_ids", []) + arch.get("missing_essential_ids", []):
        if ess_id in selected_set or ess_id in dismissed_set or ess_id in seen_rec_ids:
            continue
        feat = feature_map.get(ess_id)
        if not feat:
            continue
        if any(inc in selected_set for inc in feat.get("incompatible_with", [])):
            continue
        seen_rec_ids.add(ess_id)
        recs.append(
            FeatureRecommendationItem(
                feature_id=ess_id,
                feature_name=feat["name"],
                category=feat["category"],
                priority="required" if ess_id in arch.get("missing_essential_ids", []) else feat["priority"],
                level=feat["level"],
                depth=1,
                source_feature_id=archetype_id,
                source_feature_name=arch["label"],
                reason=f"Essential for {arch['label']}: {feat['why_useful']}",
                dependencies=feat.get("dependencies", []),
                complexity=feat["complexity"],
            )
        )

    # 3. Archetype suggested advanced features
    for adv_id in arch.get("suggested_advanced_ids", []):
        if adv_id in selected_set or adv_id in dismissed_set or adv_id in seen_rec_ids:
            continue
        feat = feature_map.get(adv_id)
        if not feat:
            continue
        if any(inc in selected_set for inc in feat.get("incompatible_with", [])):
            continue
        seen_rec_ids.add(adv_id)
        recs.append(
            FeatureRecommendationItem(
                feature_id=adv_id,
                feature_name=feat["name"],
                category=feat["category"],
                priority="optional",
                level=feat["level"],
                depth=3,
                source_feature_id=archetype_id,
                source_feature_name=arch["label"],
                reason=f"Value-add upgrade for {arch['label']}: {feat['why_useful']}",
                dependencies=feat.get("dependencies", []),
                complexity=feat["complexity"],
            )
        )

    priority_rank = {"required": 0, "recommended": 1, "optional": 2}
    recs.sort(key=lambda r: (priority_rank.get(r.priority, 9), r.depth, r.feature_name))

    # 4. Dependency validation across selected features
    missing_deps: List[FeatureDependencyAlert] = []
    seen_dep_pairs: Set[Tuple[str, str]] = set()
    for fid in selected_feature_ids:
        feat = feature_map.get(fid)
        if not feat:
            continue
        for dep_id in feat.get("dependencies", []):
            if dep_id not in selected_set and (dep_id, fid) not in seen_dep_pairs:
                dep_feat = feature_map.get(dep_id)
                if dep_feat:
                    seen_dep_pairs.add((dep_id, fid))
                    missing_deps.append(
                        FeatureDependencyAlert(
                            feature_id=dep_id,
                            feature_name=dep_feat["name"],
                            required_by_id=fid,
                            required_by_name=feat["name"],
                            reason=f"'{feat['name']}' relies on '{dep_feat['name']}' to operate properly.",
                        )
                    )

    # 5. Incompatibility detection across selected features
    incompatibilities: List[FeatureIncompatibilityAlert] = []
    seen_inc_pairs: Set[Tuple[str, str]] = set()
    for fid in selected_feature_ids:
        feat = feature_map.get(fid)
        if not feat:
            continue
        for inc_id in feat.get("incompatible_with", []):
            if inc_id in selected_set:
                pair = tuple(sorted((fid, inc_id)))
                if pair not in seen_inc_pairs:
                    seen_inc_pairs.add(pair)  # type: ignore[arg-type]
                    inc_feat = feature_map.get(inc_id)
                    if inc_feat:
                        incompatibilities.append(
                            FeatureIncompatibilityAlert(
                                feature_a_id=fid,
                                feature_a_name=feat["name"],
                                feature_b_id=inc_id,
                                feature_b_name=inc_feat["name"],
                                reason=(
                                    f"'{feat['name']}' cannot be combined with '{inc_feat['name']}' — "
                                    "choose which model matches your product."
                                ),
                            )
                        )

    return recs, missing_deps, incompatibilities


def compute_completeness_score(
    archetype_id: str,
    selected_feature_ids: List[str],
    questions: List[ClarificationQuestion],
    missing_deps: List[FeatureDependencyAlert],
) -> CompletenessScore:
    """
    Smart Project Completeness Score anchored to the project archetype's essential domains.
    Prevents hitting 100% merely by selecting many optional features.
    """
    feature_map = get_feature_map()
    arch = get_archetype_map().get(archetype_id) or get_archetype_map()["custom_business_app"]
    selected_set = set(selected_feature_ids)

    expected_ids = list(dict.fromkeys(arch.get("core_feature_ids", []) + arch.get("missing_essential_ids", [])))
    domain_defs = [
        ("core_features", "Core Features"),
        ("user_management", "User Management"),
        ("payment_system", "Payment System"),
        ("security", "Security"),
        ("notifications", "Notifications"),
        ("admin_management", "Admin Management"),
    ]

    breakdown: List[CompletenessBreakdownItem] = []
    critical_missing: List[str] = []

    answered_by_cat = {
        q.brief_category for q in questions if q.answer_status == "answered"
    }

    for dom_key, dom_label in domain_defs:
        # Target features from archetype's expected essentials for this domain
        target_feats = [
            fid
            for fid in expected_ids
            if fid in feature_map and feature_map[fid].get("completeness_domain") == dom_key
        ]

        # Ensure baseline targets exist when domain is relevant to the project
        if not target_feats:
            if dom_key == "payment_system" and not arch.get("requires_payment"):
                breakdown.append(
                    CompletenessBreakdownItem(
                        key=dom_key,
                        label=dom_label,
                        percent=100,
                        covered=0,
                        target=0,
                        applicable=False,
                        missing_items=[],
                    )
                )
                continue
            if dom_key == "notifications" and not arch.get("requires_notifications"):
                breakdown.append(
                    CompletenessBreakdownItem(
                        key=dom_key,
                        label=dom_label,
                        percent=100,
                        covered=0,
                        target=0,
                        applicable=False,
                        missing_items=[],
                    )
                )
                continue

        # Also count any selected feature belonging to this domain up to target count
        selected_in_dom = [
            fid
            for fid in selected_set
            if fid in feature_map and feature_map[fid].get("completeness_domain") == dom_key
        ]

        if not target_feats:
            # Fallback baseline target = 1 feature in domain
            covered = 1 if selected_in_dom else 0
            target = 1
            missing_names = [] if covered else [f"Select at least one {dom_label.lower()} option"]
        else:
            covered_targets = [fid for fid in target_feats if fid in selected_set]
            # Extra relevant domain picks can satisfy up to half of remaining slots only if target wasn't strict
            covered = len(covered_targets)
            target = len(target_feats)
            missing_names = [feature_map[fid]["name"] for fid in target_feats if fid not in selected_set]

        # Small boost from answered clarification questions in matching brief category
        cat_match = (
            (dom_key == "user_management" and ("user_roles" in answered_by_cat or "authentication" in answered_by_cat or "target_users" in answered_by_cat))
            or (dom_key == "payment_system" and "payment_requirements" in answered_by_cat)
            or (dom_key == "core_features" and "functional_requirements" in answered_by_cat)
        )
        raw_pct = int(round((covered / target) * 100)) if target > 0 else 100
        if cat_match and raw_pct < 100:
            raw_pct = min(95, raw_pct + 15)

        breakdown.append(
            CompletenessBreakdownItem(
                key=dom_key,
                label=dom_label,
                percent=min(100, raw_pct),
                covered=covered,
                target=target,
                applicable=True,
                missing_items=missing_names[:4],
            )
        )
        for mn in missing_names[:2]:
            if mn not in critical_missing:
                critical_missing.append(mn)

    applicable_items = [b for b in breakdown if b.applicable]
    avg_pct = (
        int(round(sum(b.percent for b in applicable_items) / len(applicable_items)))
        if applicable_items
        else 0
    )

    # Penalize slightly if unanswered HIGH priority questions or unresolved dependencies remain
    unanswered_high = sum(1 for q in questions if q.priority == "HIGH" and q.answer_status != "answered")
    dep_penalty = min(12, len(missing_deps) * 4)
    q_penalty = min(15, unanswered_high * 3)
    overall = max(5, min(100, avg_pct - dep_penalty - q_penalty))

    for dep in missing_deps[:3]:
        msg = f"Missing dependency: {dep.feature_name} (needed by {dep.required_by_name})"
        if msg not in critical_missing:
            critical_missing.insert(0, msg)

    return CompletenessScore(
        overall_percent=overall,
        breakdown=breakdown,
        critical_missing=critical_missing[:8],
    )


def compute_scope_estimation(
    archetype_id: str,
    selected_feature_ids: List[str],
    custom_features: List[CustomFeatureItem],
    missing_deps: List[FeatureDependencyAlert],
    day_rate_usd: int = 250,
) -> ScopeEstimation:
    """Compute technical requirements, suggested stack, complexity, timeline, and indicative cost."""
    feature_map = get_feature_map()
    arch = get_archetype_map().get(archetype_id) or get_archetype_map()["custom_business_app"]

    selected_feats = [feature_map[fid] for fid in selected_feature_ids if fid in feature_map]
    mandatory = [f["name"] for f in selected_feats if f["priority"] == "required"]
    recommended = [f["name"] for f in selected_feats if f["priority"] == "recommended"]
    optional = [f["name"] for f in selected_feats if f["priority"] == "optional"]
    custom_names = [c.name for c in custom_features]

    has_mobile = any(
        f["id"] in {"android_application", "ios_application", "cross_platform_app", "delivery_application"}
        for f in selected_feats
    ) or arch["core_project_type"] == "mobile_app"
    has_backend = any("backend" in f.get("technical_tags", []) for f in selected_feats) or len(selected_feats) > 4
    has_db = any("database" in f.get("technical_tags", []) for f in selected_feats) or has_backend
    has_ai = any(f.get("category_code") == "G" for f in selected_feats)
    has_maps = any(f["id"] in {"google_maps_integration", "real_time_delivery_tracking"} for f in selected_feats)
    has_video = any(f["id"] in {"video_lectures", "live_classes", "live_video_conferencing"} for f in selected_feats)

    tech_stack: List[str] = []
    if has_mobile:
        tech_stack.append("Mobile UI: React Native or Flutter (Android & iOS) + React Admin Portal")
    else:
        tech_stack.append("Frontend: React + TypeScript + Tailwind CSS")
    if has_backend:
        tech_stack.append("Backend API: Python FastAPI (or Node.js) with Pydantic validation")
    if has_db:
        tech_stack.append("Database: PostgreSQL + Redis cache (if real-time/queues needed)")
    if has_ai:
        tech_stack.append("AI Layer: Structured LLM API + deterministic rule validation")
    if has_maps:
        tech_stack.append("Maps & Geo: Google Maps Platform / Mapbox SDK")
    if has_video:
        tech_stack.append("Video Infrastructure: Cloudflare Stream / Mux + Agora or Zoom SDK")

    frontend_reqs = ["Responsive accessible UI (360px mobile to desktop)"]
    if any(f["id"] in {"shopping_cart", "checkout", "product_listings"} for f in selected_feats):
        frontend_reqs.append("Dynamic catalog filtering, cart state management, and checkout UI")
    if any("dashboard" in f["id"] for f in selected_feats):
        frontend_reqs.append("Role-specific management dashboards & data tables")
    if has_mobile:
        frontend_reqs.append("Mobile push-notification permission handling & App/Play Store builds")

    backend_reqs: List[str] = []
    if has_backend:
        backend_reqs.append("RESTful API endpoints with schema validation and auth middleware")
    if any(f["completeness_domain"] == "user_management" for f in selected_feats):
        backend_reqs.append("User registration, token/session verification, and RBAC permission guards")
    if any(f["completeness_domain"] == "payment_system" for f in selected_feats):
        backend_reqs.append("Idempotent payment order creation and webhook signature verification")
    if not backend_reqs:
        backend_reqs.append("Lightweight serverless form handler & static CDN hosting")

    database_reqs: List[str] = []
    if has_db:
        database_reqs.append("Relational schema for users, core domain entities, and audit timestamps")
        if any(f["id"] in {"order_management", "inventory_management"} for f in selected_feats):
            database_reqs.append("Transactional stock reservation & order state-history tables")
        if any(f["id"] == "medical_records" for f in selected_feats):
            database_reqs.append("Encrypted clinical records storage & automated daily backups")
    else:
        database_reqs.append("No persistent database needed for purely static showcase")

    api_reqs: List[str] = ["REST / JSON API contracts with OpenAPI documentation"]
    if any(f["id"] in {"real_time_delivery_tracking", "in_app_messaging", "live_chat", "chat_during_classes"} for f in selected_feats):
        api_reqs.append("WebSockets / Server-Sent Events for real-time updates")

    integrations: List[str] = []
    for f in selected_feats:
        if "integration" in f.get("technical_tags", []):
            integrations.append(f["name"])

    security_reqs: List[str] = [
        f["name"] for f in selected_feats if f.get("completeness_domain") == "security"
    ]
    if not security_reqs:
        security_reqs.append("HTTPS/SSL encryption & server-side input validation")

    total_days = sum(int(f.get("effort_days", 2)) for f in selected_feats)
    total_days += sum(
        4 if c.complexity == "high" else (2 if c.complexity == "medium" else 1)
        for c in custom_features
    )
    if total_days == 0:
        total_days = 4

    # Account for shared architecture reuse (~70% effective parallel/shared effort on larger scopes)
    effective_days = max(3, int(round(total_days * 0.72)))
    min_weeks = max(1, math.ceil(effective_days / 5))
    max_weeks = max(min_weeks + 1, math.ceil((effective_days * 1.35) / 5))

    if effective_days <= 10:
        complexity_tier = "Low"
    elif effective_days <= 25:
        complexity_tier = "Medium"
    elif effective_days <= 45:
        complexity_tier = "High"
    else:
        complexity_tier = "Enterprise"

    min_cost = effective_days * day_rate_usd
    max_cost = int(round(effective_days * 1.35)) * day_rate_usd

    return ScopeEstimation(
        project_archetype=arch["label"],
        selected_count=len(selected_feats) + len(custom_features),
        mandatory_features=mandatory,
        recommended_features=recommended,
        optional_features=optional,
        custom_features=custom_names,
        technical_dependencies=[d.reason for d in missing_deps]
        + [
            f"{f['name']} requires {', '.join(feature_map[d]['name'] for d in f.get('dependencies', []) if d in feature_map)}"
            for f in selected_feats
            if f.get("dependencies")
        ],
        suggested_tech_stack=tech_stack,
        frontend_requirements=frontend_reqs,
        backend_requirements=backend_reqs,
        database_requirements=database_reqs,
        api_requirements=api_reqs,
        third_party_integrations=integrations or ["None selected yet"],
        security_requirements=security_reqs,
        complexity_tier=complexity_tier,
        estimated_days_range=f"{effective_days}–{int(round(effective_days * 1.35))} developer days",
        estimated_timeline=f"{min_weeks}–{max_weeks} Weeks",
        indicative_estimate_usd=f"${min_cost:,}–${max_cost:,} USD (indicative only — not a guaranteed quote, configured at ${day_rate_usd}/day)",
    )


def analyze_custom_feature_input(
    name: str,
    description: str,
    selected_feature_ids: List[str],
) -> CustomFeatureItem:
    """Analyze a custom client feature and infer category, complexity, dependencies, and related library features."""
    combined = f"{name} {description}".lower()
    feature_map = get_feature_map()

    category = "Additional & Domain Features"
    complexity = "medium"
    deps: List[str] = []
    related: List[str] = []

    keyword_rules = [
        (["pay", "stripe", "razorpay", "upi", "wallet", "billing", "invoice", "refund"], "E-Commerce Features", ["payment_gateway_integration", "payment_security"], ["invoice_generation", "payment_transaction_history"]),
        (["login", "auth", "otp", "role", "permission", "sso"], "Authentication & User Management", ["email_registration", "secure_authentication"], ["role_based_access", "two_factor_auth"]),
        (["ai", "gpt", "llm", "smart", "recommend", "predict", "voice"], "AI & Automation Features", ["api_security"], ["ai_recommendations", "ai_chatbot"]),
        (["chat", "sms", "whatsapp", "email", "notify", "notification", "alert"], "Communication Features", [], ["push_notifications", "email_notifications", "whatsapp_integration"]),
        (["book", "schedule", "slot", "calendar", "appointment", "rent", "ride"], "Booking & Appointment Features", ["available_time_slots"], ["online_booking", "automated_reminders"]),
        (["map", "gps", "location", "track", "delivery"], "Additional & Domain Features", ["location_services"], ["google_maps_integration", "real_time_delivery_tracking"]),
        (["report", "analytics", "export", "csv", "dashboard", "admin"], "Dashboard & Management", ["admin_dashboard"], ["analytics_dashboard", "export_reports"]),
        (["upload", "file", "pdf", "document", "image", "video"], "Additional & Domain Features", ["file_uploads", "cloud_storage"], ["pdf_generation", "document_management"]),
    ]

    for kws, cat, dep_ids, rel_ids in keyword_rules:
        if any(k in combined for k in kws):
            category = cat
            for d in dep_ids:
                if d in feature_map and d not in deps:
                    deps.append(d)
            for r in rel_ids:
                if r in feature_map and r not in related:
                    related.append(r)

    if any(w in combined for w in ["real-time", "live", "ai", "streaming", "multi-vendor", "sync", "encryption"]):
        complexity = "high"
    elif any(w in combined for w in ["simple", "static", "link", "badge", "button", "form"]):
        complexity = "low"

    return CustomFeatureItem(
        id=f"custom-{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-') or 'feature'}",
        name=name.strip(),
        description=description.strip(),
        category=category,
        complexity=complexity,
        inferred_dependencies=[d for d in deps if d not in selected_feature_ids],
        related_feature_ids=related[:6],
    )


def compose_requirement_report(payload: RequirementReportRequest) -> RequirementReportResponse:
    """
    Generate the 19-section Client Final Requirement Report using strictly confirmed facts,
    explicitly saved clarification answers, and explicitly selected/custom features.
    """
    feature_map = get_feature_map()
    arch = get_archetype_map().get(payload.archetype_id) or get_archetype_map()["custom_business_app"]

    selected_feats = [feature_map[fid] for fid in payload.selected_feature_ids if fid in feature_map]
    _, missing_deps, incompatibilities = compute_next_level_recommendations(
        payload.archetype_id, payload.selected_feature_ids
    )
    completeness = compute_completeness_score(
        payload.archetype_id, payload.selected_feature_ids, payload.questions, missing_deps
    )
    scope = compute_scope_estimation(
        payload.archetype_id,
        payload.selected_feature_ids,
        payload.custom_features,
        missing_deps,
        day_rate_usd=payload.day_rate_usd,
    )

    confirmed = [f for f in payload.findings if f.status == "confirmed"]
    answered_qs = [q for q in payload.questions if q.answer_status == "answered"]
    pending_qs = [q for q in payload.questions if q.answer_status != "answered"]

    def _ans_text(q: ClarificationQuestion) -> str:
        parts = [o for o in q.selected_options if o.strip()]
        if q.custom_answer.strip():
            parts.append(f"Other: {q.custom_answer.strip()}")
        return ", ".join(parts)

    # Extract answered target audience & user roles if supplied, else archetype context note
    target_audience_items = [
        f"{q.related_topic}: {_ans_text(q)}"
        for q in answered_qs
        if q.brief_category == "target_users"
    ] or [f"Primary Audience ({arch['label']}): {arch['target_audience']}"]

    user_roles_items = [
        f"{q.related_topic}: {_ans_text(q)}"
        for q in answered_qs
        if q.brief_category == "user_roles"
    ] or [f"Expected Role Model ({arch['label']}): {', '.join(arch['default_user_roles'])} — To be confirmed"]

    selected_names = [f["name"] for f in selected_feats] + [f"{c.name} (Custom)" for c in payload.custom_features]
    feature_desc_items = [
        f"{f['name']} [{f['level'].title()} · {f['priority'].title()}]: {f['description']}"
        for f in selected_feats
    ] + [
        f"{c.name} [Custom · {c.complexity.title()}]: {c.description}"
        for c in payload.custom_features
    ]

    required_items = [f"{f['name']} — {f['why_useful']}" for f in selected_feats if f["priority"] == "required"]
    optional_items = [f"{f['name']} — {f['why_useful']}" for f in selected_feats if f["priority"] == "optional"]
    advanced_items = [f"{f['name']} — {f['description']}" for f in selected_feats if f["level"] == "advanced"]
    recommended_items = [f"{f['name']} — {f['why_useful']}" for f in selected_feats if f["priority"] == "recommended"]

    functional_items = [
        f"Confirmed from request: {f.title} (\"{f.source_phrase}\")" for f in confirmed
    ] + [
        f"Clarified ({q.related_topic}): {_ans_text(q)}" for q in answered_qs
    ] + [
        f"Selected capability: {f['name']}" for f in selected_feats if f.get("category_code") in {"A", "B", "D", "E", "F", "H"}
    ]

    non_functional_items = [
        "Responsive layout across mobile (360px+), tablet, and desktop screens",
        "Clear error handling, loading states, and accessible keyboard navigation",
        f"Overall Requirement Completeness Score: {completeness.overall_percent}%",
    ]
    if any(f["id"] == "accessibility_support" for f in selected_feats):
        non_functional_items.append("WCAG contrast & keyboard focus accessibility support")

    timeline_items = [
        f"{q.related_topic}: {_ans_text(q)}"
        for q in answered_qs
        if q.brief_category == "timeline"
    ] + [
        f"Estimated Engineering Timeline: {scope.estimated_timeline} ({scope.estimated_days_range}, Complexity: {scope.complexity_tier})",
        scope.indicative_estimate_usd,
    ]

    pending_items = [
        f"[{q.priority}] {q.related_topic}: {q.question} ({'Not decided yet — To be confirmed' if q.answer_status == 'not_decided' else 'To be confirmed'})"
        for q in pending_qs
    ] + [
        f"Missing dependency: {d.reason}" for d in missing_deps
    ] + [
        f"Compatibility warning: {inc.reason}" for inc in incompatibilities
    ]

    raw_sections: List[Tuple[str, str, List[str]]] = [
        ("project_overview", "Project Overview", [
            f"Original Client Request: \"{payload.request_text}\"",
            f"Detected Archetype: {arch['label']} — {arch['description']}",
            f"Requirement Completeness: {completeness.overall_percent}%",
        ]),
        ("client_objective", "Client Objective", [
            payload.client_objective or arch["description"],
            *[f"Verified Goal: {f.title} (\"{f.source_phrase}\")" for f in confirmed if f.category == "purpose"],
        ]),
        ("project_type", "Project Type", [
            f"{payload.project_type_label} ({arch['label']})",
        ]),
        ("target_audience", "Target Audience", target_audience_items),
        ("selected_features", "Selected Features", selected_names or ["No library features selected yet — To be confirmed"]),
        ("feature_descriptions", "Feature Descriptions", feature_desc_items or ["To be confirmed"]),
        ("required_features", "Required Features", required_items or ["None explicitly selected yet — see Pending Clarifications"]),
        ("optional_features", "Optional Features", optional_items or ["No optional features selected"]),
        ("advanced_features", "Advanced Features", advanced_items or ["No advanced features selected"]),
        ("recommended_features", "Recommended Features", recommended_items or ["None selected yet"]),
        ("user_roles", "User Roles", user_roles_items),
        ("functional_requirements", "Functional Requirements", functional_items or ["To be confirmed"]),
        ("non_functional_requirements", "Non-Functional Requirements", non_functional_items),
        ("technical_requirements", "Technical Requirements", [
            *scope.suggested_tech_stack,
            *scope.frontend_requirements,
            *scope.backend_requirements,
            *scope.database_requirements,
            *scope.api_requirements,
        ]),
        ("third_party_integrations", "Third-Party Integrations", scope.third_party_integrations),
        ("security_requirements", "Security Requirements", scope.security_requirements),
        ("pending_clarifications", "Pending Clarifications", pending_items or ["All clarification questions and dependencies resolved."]),
        ("project_scope", "Project Scope", [
            f"Total Selected Features: {scope.selected_count} ({len(scope.mandatory_features)} mandatory, {len(scope.recommended_features)} recommended, {len(scope.optional_features)} optional, {len(scope.custom_features)} custom)",
            *[f"Custom Feature: {c.name} — {c.description}" for c in payload.custom_features],
            *[f"Critical Gap Remaining: {g}" for g in completeness.critical_missing],
        ]),
        ("estimated_timeline", "Estimated Timeline", timeline_items),
    ]

    brief_sections: List[BriefSection] = []
    for key, title, items in raw_sections:
        has_open = any("To be confirmed" in it or "Pending" in title or "Missing dependency" in it for it in items)
        tag = "to_be_confirmed" if (key == "pending_clarifications" and pending_items) else ("mixed" if has_open else "confirmed_only")
        brief_sections.append(
            BriefSection(
                key=key,
                title=title,
                items=items,
                summary=f"{len(items)} item(s) documented.",
                status_tag=tag,  # type: ignore[arg-type]
                user_edited=False,
            )
        )

    return RequirementReportResponse(
        report=ProjectBrief(
            banner="CLIENT REQUIREMENT DISCOVERY REPORT — REVIEW BEFORE SHARING",
            project_type_label=f"{payload.project_type_label} · {arch['label']}",
            sections=brief_sections,
        ),
        completeness=completeness,
        scope_estimation=scope,
    )
