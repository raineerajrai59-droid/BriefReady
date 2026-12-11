from fastapi.testclient import TestClient

from app.discovery.discovery_engine import (
    load_archetypes_config,
    load_feature_library,
)
from app.main import create_app


def test_feature_library_and_archetype_graph_integrity():
    lib = load_feature_library()
    archs = load_archetypes_config()["archetypes"]

    category_codes = {c["code"] for c in lib["categories"]}
    assert category_codes == {"A", "B", "C", "D", "E", "F", "G", "H", "I", "J"}

    feature_ids = [f["id"] for f in lib["features"]]
    assert len(feature_ids) == len(set(feature_ids)), "Duplicate feature IDs found"
    id_set = set(feature_ids)
    assert len(id_set) >= 100

    for feat in lib["features"]:
        for dep in feat.get("dependencies", []):
            assert dep in id_set, f"Missing dependency '{dep}' on '{feat['id']}'"
        for rel in feat.get("related_features", []):
            assert rel in id_set, f"Missing related feature '{rel}' on '{feat['id']}'"
        for nxt in feat.get("recommended_next", []):
            assert nxt["feature_id"] in id_set, f"Missing next recommendation '{nxt['feature_id']}' on '{feat['id']}'"
            assert nxt["reason"]
        for inc in feat.get("incompatible_with", []):
            assert inc in id_set, f"Missing incompatibility '{inc}' on '{feat['id']}'"

    for arch in archs:
        for fid in arch["core_feature_ids"] + arch["missing_essential_ids"] + arch["suggested_advanced_ids"]:
            assert fid in id_set, f"Archetype '{arch['id']}' references unknown feature '{fid}'"


def test_multi_level_recommendation_engine_ecommerce_and_learning():
    app = create_app()
    client = TestClient(app)

    # E-Commerce -> Payment Gateway -> Razorpay/Stripe/UPI + Failure/Refund/History/Security
    r1 = client.post(
        "/api/v1/features/recommend",
        json={
            "archetype_id": "ecommerce_website",
            "selected_feature_ids": ["ecommerce_website", "payment_gateway_integration", "order_management"],
        },
    )
    assert r1.status_code == 200
    rec_ids_1 = {r["feature_id"] for r in r1.json()["recommendations"]}
    for expected in [
        "razorpay_integration",
        "stripe_integration",
        "paypal_integration",
        "upi_payments",
        "payment_failure_handling",
        "refund_management",
        "payment_transaction_history",
        "payment_security",
        "order_tracking",
        "order_status_notifications",
        "invoice_generation",
        "return_refund_management",
        "cancellation_management",
        "delivery_partner_integration",
    ]:
        assert expected in rec_ids_1

    # Level 3: Selecting delivery_partner_integration surfaces delivery tracking, dashboard, ETA, charges
    r2 = client.post(
        "/api/v1/features/recommend",
        json={
            "archetype_id": "ecommerce_website",
            "selected_feature_ids": [
                "ecommerce_website",
                "order_management",
                "delivery_partner_integration",
            ],
        },
    )
    assert r2.status_code == 200
    rec_ids_2 = {r["feature_id"] for r in r2.json()["recommendations"]}
    for expected in [
        "real_time_delivery_tracking",
        "delivery_partner_dashboard",
        "delivery_assignment",
        "delivery_status_notifications",
        "estimated_delivery_time",
        "delivery_charges_calculation",
    ]:
        assert expected in rec_ids_2

    # Online Learning: Video Lectures + Live Classes next-level chains
    r3 = client.post(
        "/api/v1/features/recommend",
        json={
            "archetype_id": "online_learning",
            "selected_feature_ids": ["educational_website", "video_lectures", "live_classes"],
        },
    )
    assert r3.status_code == 200
    rec_ids_3 = {r["feature_id"] for r in r3.json()["recommendations"]}
    for expected in [
        "video_upload",
        "video_streaming",
        "video_quality_selection",
        "video_progress_saving",
        "playback_speed_control",
        "video_download_permissions",
        "drm_protection",
        "video_hosting_integration",
        "live_video_conferencing",
        "screen_sharing",
        "chat_during_classes",
        "attendance_tracking",
        "class_recording",
        "teacher_scheduling",
        "student_notifications",
    ]:
        assert expected in rec_ids_3


def test_dependency_and_incompatibility_and_completeness_guardrails():
    app = create_app()
    client = TestClient(app)

    # Checkout without shopping_cart triggers dependency alert;
    # no_login_required + email_registration triggers incompatibility alert;
    # selecting only unrelated optional items cannot reach 100% completeness.
    resp = client.post(
        "/api/v1/features/recommend",
        json={
            "archetype_id": "fashion_ecommerce",
            "selected_feature_ids": [
                "checkout",
                "no_login_required",
                "email_registration",
                "dark_light_theme",
                "multi_language_support",
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()

    dep_pairs = {(d["feature_id"], d["required_by_id"]) for d in data["missing_dependencies"]}
    assert ("shopping_cart", "checkout") in dep_pairs

    inc_pairs = {tuple(sorted((i["feature_a_id"], i["feature_b_id"]))) for i in data["incompatibilities"]}
    assert ("email_registration", "no_login_required") in inc_pairs

    assert data["completeness"]["overall_percent"] < 60
    assert len(data["completeness"]["critical_missing"]) >= 2


def test_acceptance_scenarios_across_project_categories():
    app = create_app()
    client = TestClient(app)

    scenarios = [
        ("I want to create an online shopping application for clothes.", "fashion_ecommerce"),
        ("I want a food delivery application.", "food_delivery"),
        ("Build a portfolio website.", "portfolio_website"),
        ("Create a hospital management system.", "hospital_management"),
        ("Build a social media application.", "social_media"),
        ("Build an online learning platform.", "online_learning"),
        ("Build an online booking system.", "booking_system"),
        ("Develop a custom business application.", "custom_business_app"),
    ]

    for text, expected_archetype in scenarios:
        r = client.post("/api/v1/analyze", json={"request_text": text})
        assert r.status_code == 200
        body = r.json()
        assert body["discovery"] is not None
        assert body["discovery"]["archetype_id"] == expected_archetype
        assert len(body["discovery"]["recommended_next"]) >= 3


def test_custom_feature_analysis_and_19_section_report_and_pdf():
    app = create_app()
    client = TestClient(app)

    analysis = client.post(
        "/api/v1/analyze",
        json={"request_text": "I want to create an online shopping application for clothes."},
    ).json()

    # Custom feature addition analyzes dependencies & related features
    custom_resp = client.post(
        "/api/v1/features/custom-analyze",
        json={
            "name": "Virtual Size Advisor AI",
            "description": "AI assistant helping buyers pick the right shirt size using height and weight.",
            "selected_feature_ids": analysis["discovery"]["detected_feature_ids"],
        },
    )
    assert custom_resp.status_code == 200
    custom_feat = custom_resp.json()
    assert custom_feat["category"] == "AI & Automation Features"
    assert "ai_recommendations" in custom_feat["related_feature_ids"]

    selected = list(
        dict.fromkeys(
            analysis["discovery"]["detected_feature_ids"]
            + ["payment_gateway_integration", "order_management", "size_guide"]
        )
    )

    report_resp = client.post(
        "/api/v1/discovery/report",
        json={
            "request_text": analysis["request_text"],
            "project_type_label": analysis["brief"]["project_type_label"],
            "archetype_id": analysis["discovery"]["archetype_id"],
            "client_objective": analysis["discovery"]["client_objective"],
            "findings": analysis["findings"],
            "questions": analysis["questions"],
            "selected_feature_ids": selected,
            "custom_features": [custom_feat],
            "day_rate_usd": 300,
        },
    )
    assert report_resp.status_code == 200
    report_data = report_resp.json()
    sections = report_data["report"]["sections"]
    assert len(sections) == 19
    assert [s["title"] for s in sections] == [
        "Project Overview",
        "Client Objective",
        "Project Type",
        "Target Audience",
        "Selected Features",
        "Feature Descriptions",
        "Required Features",
        "Optional Features",
        "Advanced Features",
        "Recommended Features",
        "User Roles",
        "Functional Requirements",
        "Non-Functional Requirements",
        "Technical Requirements",
        "Third-Party Integrations",
        "Security Requirements",
        "Pending Clarifications",
        "Project Scope",
        "Estimated Timeline",
    ]
    assert "$300/day" in report_data["scope_estimation"]["indicative_estimate_usd"]

    # Confirm 19-section report also exports cleanly to PDF via existing /api/v1/export/pdf
    pdf_resp = client.post(
        "/api/v1/export/pdf",
        json={
            "project_type_label": report_data["report"]["project_type_label"],
            "banner": report_data["report"]["banner"],
            "sections": sections,
            "questions": analysis["questions"],
            "deliverables": analysis["deliverables"],
        },
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF")
