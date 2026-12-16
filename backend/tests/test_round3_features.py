import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi.testclient import TestClient
import pytest

from app.ai.provider import LLMProvider
from app.ai.question_ai import detect_requirement_conflicts, generate_smart_clarification_questions
from app.auth.security import hash_token
from app.config.settings import Settings
from app.db.database import init_db
from app.main import create_app
from app.schemas.analysis import ProjectTypeHint, RuleScanSummary
from app.schemas.collaboration import GenerateQuestionsRequest
from app.services.comparison_engine import compare_project_versions


class StubJsonProvider(LLMProvider):
    provider_name = "stub_round3_llm"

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
        return "{}"

    async def complete_json(self, system_prompt: str, user_prompt: str) -> str:
        item = self.responses[min(self.calls, len(self.responses) - 1)]
        self.calls += 1
        if isinstance(item, Exception):
            raise item
        return item


def _make_client(tmp_path: Path) -> tuple[TestClient, str]:
    db_file = str(tmp_path / "round3_test.db")
    app = create_app()
    app.state.db_path = init_db(db_file)
    return TestClient(app), db_file


def _sample_analysis_payload(client: TestClient) -> dict:
    resp = client.post(
        "/api/v1/analyze",
        json={
            "request_text": (
                "Build a modern e-commerce web application quickly with product listings, "
                "payment gateway, order tracking, and simple admin dashboard."
            ),
            "project_type_hint": "ecommerce",
        },
    )
    assert resp.status_code == 200
    return resp.json()


@pytest.mark.asyncio
async def test_ai_question_generator_llm_retry_conflict_detection_and_rules_fallback():
    client_req = "Build a modern e-commerce store quickly with user profiles, payment gateway, and simple admin panel."
    # First test deterministic conflict detection (urgent timing + heavy features + simplicity contradiction)
    from app.schemas.analysis import FindingItem

    sample_findings = [
        FindingItem(
            id="f-1",
            title="E-commerce storefront",
            category="purpose",
            status="confirmed",
            priority="HIGH",
            source_phrase="e-commerce store",
            explanation="Confirmed domain scope.",
            brief_section="confirmed_scope",
            origin="ai+verified",
        ),
        FindingItem(
            id="f-2",
            title="Modern & simple design",
            category="design",
            status="unclear",
            priority="MEDIUM",
            source_phrase="modern",
            explanation="Modern is subjective.",
            brief_section="design_direction",
            origin="rule_detected",
        ),
    ]
    conflicts = detect_requirement_conflicts(
        request_text=client_req,
        findings=sample_findings,
        selected_feature_ids=["payment_gateway_integration", "admin_dashboard", "user_profiles"],
        existing_questions=[],
    )
    assert len(conflicts) >= 2
    assert any("Timeline" in str(c["title"]) for c in conflicts)

    # Test LLM + 1 retry on malformed JSON
    valid_ai_json = json.dumps(
        {
            "detected_conflicts": ["Tight delivery window conflicts with full custom admin dashboard."],
            "questions": [
                {
                    "question_title": "Checkout Failure Handling",
                    "question": "What should happen if a customer payment fails during checkout?",
                    "why_needed": "Clarifies retry flows, order hold timeouts, and failure notifications.",
                    "priority": "HIGH",
                    "related_finding_id": "f-1",
                    "related_topic": "Payment Error Recovery",
                    "issue_type": "technical_decision",
                    "options": ["Allow instant retry", "Hold order for 15 minutes", "Cancel immediately"],
                    "selection_mode": "single",
                    "brief_category": "payment_requirements",
                }
            ],
        }
    )
    provider = StubJsonProvider(["not-json", valid_ai_json])
    settings_with_key = Settings(ai_provider="gemini", ai_api_key="test-key")
    req = GenerateQuestionsRequest(
        request_text=client_req,
        project_type="ecommerce",
        domain_context="retail",
        findings=sample_findings,
        existing_questions=[],
        selected_feature_ids=["payment_gateway_integration", "admin_dashboard"],
    )
    res_llm = await generate_smart_clarification_questions(req, settings_with_key, provider_override=provider)
    assert provider.calls == 2
    assert res_llm.mode == "llm+rules"
    assert any(q.question_title == "Checkout Failure Handling" for q in res_llm.generated_questions)
    assert any(q.issue_type == "conflict" for q in res_llm.generated_questions)

    # Test deterministic rules_only fallback when unkeyed
    settings_no_key = Settings(ai_provider="none", ai_api_key="")
    res_rules = await generate_smart_clarification_questions(req, settings_no_key)
    assert res_rules.mode == "rules_only"
    assert len(res_rules.generated_questions) >= 2


def test_question_generate_and_pdf_export_endpoints(tmp_path: Path):
    client, _ = _make_client(tmp_path)
    analysis = _sample_analysis_payload(client)

    gen_resp = client.post(
        "/api/v1/questions/generate",
        json={
            "request_text": analysis["request_text"],
            "project_type": analysis["project_type"],
            "findings": analysis["findings"],
            "existing_questions": analysis["questions"],
            "selected_feature_ids": ["payment_gateway_integration", "admin_dashboard", "order_tracking"],
        },
    )
    assert gen_resp.status_code == 200
    gen_data = gen_resp.json()
    assert len(gen_data["generated_questions"]) >= 1
    assert gen_data["mode"] in ("rules_only", "llm+rules")

    pdf_resp = client.post(
        "/api/v1/questions/export/pdf",
        json={
            "project_name": "E-Commerce Launch",
            "questions": analysis["questions"] + gen_data["generated_questions"],
            "detected_conflicts": gen_data["detected_conflicts"],
        },
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content[:4] == b"%PDF"


def test_guest_collaboration_security_sharing_visibility_expiry_revocation_and_migration(tmp_path: Path):
    client, db_file = _make_client(tmp_path)
    analysis = _sample_analysis_payload(client)

    # 1. Guest creates backed collaboration project
    ensure_resp = client.post(
        "/api/v1/collab/projects/ensure",
        json={
            "name": "Guest E-Commerce Portal",
            "project_description": "Online store with payments and tracking",
            "request_text": analysis["request_text"],
            "project_type_hint": "ecommerce",
            "archetype_id": "ecommerce",
            "archetype_label": "E-Commerce Website",
            "selected_feature_ids": ["payment_gateway_integration", "order_tracking"],
            "analysis": analysis,
        },
    )
    assert ensure_resp.status_code == 200
    state = ensure_resp.json()
    assert state["owner_type"] == "guest"
    guest_key = state["guest_owner_key"]
    assert guest_key
    project_id = state["project_id"]

    # 2. Unauthorized access attempts must fail
    assert client.get(f"/api/v1/collab/projects/{project_id}/state").status_code == 401
    assert (
        client.get(
            f"/api/v1/collab/projects/{project_id}/state",
            headers={"X-Guest-Owner-Key": "wrong-key-value"},
        ).status_code
        == 403
    )

    # 3. Share link with strict visibility allowlist (hide original request, hide missing, hide scope estimate)
    share_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/shares",
        headers={"X-Guest-Owner-Key": guest_key},
        json={
            "share_kind": "both",
            "title": "Round 3 Client Review",
            "expires_in_hours": 72,
            "visibility_config": {
                "show_original_request": False,
                "show_confirmed": True,
                "show_unclear": True,
                "show_missing": False,
                "show_deliverables": True,
                "show_scope_estimate": False,
                "visible_brief_sections": ["Project Overview", "Confirmed Scope"],
                "allow_comments": True,
                "allow_requirement_approval": True,
            },
            "revision_summary": "Initial published brief for client sign-off",
        },
    )
    assert share_resp.status_code == 201
    share_data = share_resp.json()
    raw_token = share_data["share_token"]
    share_id = share_data["share_link"]["id"]
    assert share_data["published_version"]["is_published"] is True

    # 4. Zero-registration client portal honors visibility allowlist strictly
    portal_resp = client.get(f"/api/v1/public/shares/{raw_token}")
    assert portal_resp.status_code == 200
    portal = portal_resp.json()
    assert portal["request_text"] is None
    assert portal["scope_estimation"] is None
    assert all(f["status"] != "missing" for f in portal["findings"])
    assert len(portal["brief"]["sections"]) == 2
    assert all(s["title"] in {"Project Overview", "Confirmed Scope"} for s in portal["brief"]["sections"])

    # Invalid token returns 404
    assert client.get("/api/v1/public/shares/nonexistent-token-123").status_code == 404

    # 5. Client submits questionnaire without registration
    first_q = portal["questions"][0]
    first_opt = first_q["options"][0] if first_q["options"] else ""
    q_submit = client.post(
        f"/api/v1/public/shares/{raw_token}/questionnaire",
        json={
            "client_name": "Priya Verma",
            "client_email": "priya@clientco.com",
            "answers": [
                {
                    "question_id": first_q["id"],
                    "selected_options": [first_opt] if first_opt else [],
                    "custom_answer": "Prefer launch within 6 weeks",
                    "not_decided": False,
                }
            ],
            "overall_note": "Please confirm Phase 1 timeline.",
            "idempotency_key": "idem-q-1",
        },
    )
    assert q_submit.status_code == 200
    assert q_submit.json()["duplicate_ignored"] is False

    # Same idempotency_key safely ignored; different attempt blocked as duplicate (409)
    q_idem = client.post(
        f"/api/v1/public/shares/{raw_token}/questionnaire",
        json={
            "client_name": "Priya Verma",
            "answers": [{"question_id": first_q["id"], "selected_options": [first_opt] if first_opt else []}],
            "idempotency_key": "idem-q-1",
        },
    )
    assert q_idem.status_code == 200
    assert q_idem.json()["duplicate_ignored"] is True

    q_dup = client.post(
        f"/api/v1/public/shares/{raw_token}/questionnaire",
        json={
            "client_name": "Priya Verma",
            "answers": [{"question_id": first_q["id"], "selected_options": [first_opt] if first_opt else []}],
            "idempotency_key": "idem-q-2",
        },
    )
    assert q_dup.status_code == 409

    # Crucial rule: Client response must NOT auto-confirm requirements into confirmed scope
    updated_state = client.get(
        f"/api/v1/collab/projects/{project_id}/state",
        headers={"X-Guest-Owner-Key": guest_key},
    ).json()
    stored_q = next(q for q in updated_state["latest_analysis"]["questions"] if q["id"] == first_q["id"])
    assert stored_q["sent_status"] == "responded"
    assert stored_q["answer_status"] == "unanswered"

    # Freelancer explicitly reviews and accepts the response
    rev_q = client.post(
        f"/api/v1/collab/projects/{project_id}/questions/review",
        headers={"X-Guest-Owner-Key": guest_key},
        json={
            "question_id": first_q["id"],
            "decision": "accept",
            "final_selected_options": [first_opt] if first_opt else [],
            "final_custom_answer": "Prefer launch within 6 weeks",
            "review_note": "Approved into brief timeline notes.",
            "promote_related_finding": False,
        },
    )
    assert rev_q.status_code == 200
    accepted_q = next(q for q in rev_q.json()["latest_analysis"]["questions"] if q["id"] == first_q["id"])
    assert accepted_q["sent_status"] == "accepted"
    assert accepted_q["answer_status"] == "answered"

    # 6. Revoking link prevents further access with 410
    revoke_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/shares/{share_id}/revoke",
        headers={"X-Guest-Owner-Key": guest_key},
    )
    assert revoke_resp.status_code == 200
    assert revoke_resp.json()["is_active"] is False
    assert client.get(f"/api/v1/public/shares/{raw_token}").status_code == 410

    # Also test expired link check directly via DB timestamp
    share2_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/shares",
        headers={"X-Guest-Owner-Key": guest_key},
        json={"share_kind": "brief_review", "title": "Expiring Link", "expires_in_hours": 1},
    ).json()
    past_iso = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    with sqlite3.connect(db_file) as conn:
        conn.execute(
            "UPDATE share_links SET expires_at = ? WHERE id = ?",
            (past_iso, share2_resp["share_link"]["id"]),
        )
        conn.commit()
    assert client.get(f"/api/v1/public/shares/{share2_resp['share_token']}").status_code == 410

    # 7. Guest signs up and migrates guest collaboration project + shares + audit logs cleanly
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Freelancer Maya",
            "email": "maya@studio.dev",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    mig = client.post(
        "/api/v1/collab/migrate-guest",
        headers={"Authorization": f"Bearer {token}", "X-Guest-Owner-Key": guest_key},
    )
    assert mig.status_code == 200
    assert mig.json()["migrated_count"] == 1


def test_client_approval_feedback_versions_restore_and_scope_comparison(tmp_path: Path):
    client, _ = _make_client(tmp_path)
    analysis = _sample_analysis_payload(client)

    # Register user and create backed project
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Dev Lead",
            "email": "lead@briefready.dev",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    auth_hdr = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    ensure_resp = client.post(
        "/api/v1/collab/projects/ensure",
        headers=auth_hdr,
        json={
            "name": "Marketplace Platform",
            "project_description": "Storefront + Payments",
            "request_text": analysis["request_text"],
            "archetype_id": "ecommerce",
            "archetype_label": "E-Commerce Website",
            "selected_feature_ids": ["product_listings", "shopping_cart", "payment_gateway_integration"],
            "analysis": analysis,
            "completeness_percent": 65,
            "readiness_score": 60,
        },
    )
    assert ensure_resp.status_code == 200
    state = ensure_resp.json()
    project_id = state["project_id"]
    v1_id = state["versions"][0]["id"]

    # Share brief for review (publishes v2)
    share_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/shares",
        headers=auth_hdr,
        json={
            "share_kind": "brief_review",
            "title": "v2 Client Sign-off",
            "revision_summary": "Ready for requirement approval",
        },
    )
    assert share_resp.status_code == 201
    raw_token = share_resp.json()["share_token"]
    v2_id = share_resp.json()["published_version"]["id"]
    v2_num = share_resp.json()["published_version"]["version_number"]
    assert v2_num >= 2

    findings = analysis["findings"]
    assert len(findings) >= 3
    f0, f1, f2 = findings[0], findings[1], findings[2]

    # Rejecting a requirement without comment/reason returns 400
    bad_reject = client.post(
        f"/api/v1/public/shares/{raw_token}/review",
        json={
            "client_name": "Client Owner",
            "requirement_reviews": [
                {"finding_id": f2["id"], "collaboration_status": "rejected", "comment": "", "suggested_change_text": ""}
            ],
        },
    )
    assert bad_reject.status_code == 400

    # Valid review: approve f0, changes_requested on f1, rejected with reason on f2
    good_review = client.post(
        f"/api/v1/public/shares/{raw_token}/review",
        json={
            "client_name": "Client Owner",
            "client_email": "owner@client.com",
            "overall_feedback": "Core store approved, need changes on timeline and drop legacy module.",
            "requirement_reviews": [
                {"finding_id": f0["id"], "collaboration_status": "approved", "comment": "Confirmed scope."},
                {
                    "finding_id": f1["id"],
                    "collaboration_status": "changes_requested",
                    "comment": "Please support UPI as well.",
                    "suggested_change_text": f"{f1['title']} with UPI & Cards",
                },
                {
                    "finding_id": f2["id"],
                    "collaboration_status": "rejected",
                    "comment": "Not needed in Phase 1 budget.",
                },
            ],
            "idempotency_key": "rev-1",
        },
    )
    assert good_review.status_code == 200

    # Verify collaboration_status kept strictly separate from classification status
    post_review_state = client.get(f"/api/v1/collab/projects/{project_id}/state", headers=auth_hdr).json()
    post_findings = {f["id"]: f for f in post_review_state["latest_analysis"]["findings"]}
    assert post_findings[f0["id"]]["collaboration_status"] == "approved"
    assert post_findings[f0["id"]]["status"] == f0["status"]
    assert post_findings[f1["id"]]["collaboration_status"] == "changes_requested"
    assert post_findings[f2["id"]]["collaboration_status"] == "rejected"
    assert post_findings[f2["id"]]["status"] == f2["status"]
    assert post_review_state["approval_summary"]["approved"] >= 1
    assert post_review_state["approval_summary"]["rejected"] >= 1

    # Freelancer accepts client's suggested modification on f1 and modifies project scope (adds new requirement + deliverable + feature)
    dec_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/feedback/decision",
        headers=auth_hdr,
        json={
            "finding_id": f1["id"],
            "decision": "accept_change",
            "updated_title": f"{f1['title']} (Updated w/ UPI)",
            "updated_explanation": "Updated after client review to include UPI payments.",
            "freelancer_note": "Accepted client modification.",
        },
    )
    assert dec_resp.status_code == 200

    # Modify f0 (which was previously approved!) & add a brand-new requirement + deliverable, then ensure + publish v3
    modified_analysis = json.loads(json.dumps(dec_resp.json()["latest_analysis"]))
    for f in modified_analysis["findings"]:
        if f["id"] == f0["id"]:
            f["explanation"] = f"{f['explanation']} Expanded for multi-currency storefront checkout."
    modified_analysis["findings"].append(
        {
            "id": "f-new-shipping",
            "title": "Automated Courier Label Generation",
            "category": "feature",
            "status": "confirmed",
            "priority": "HIGH",
            "source_phrase": "automated courier integration",
            "explanation": "Generates shipping labels upon order dispatch.",
            "brief_section": "confirmed_scope",
            "origin": "user_edited",
            "collaboration_status": "pending_review",
            "depends_on": [f0["id"]],
        }
    )
    modified_analysis["deliverables"].append(
        {
            "id": "del-shipping-api",
            "name": "Courier Dispatch & Tracking Module",
            "description": "API integration for shipping label creation",
            "group": "confirmed",
            "status": "confirmed",
        }
    )

    ensure2 = client.post(
        "/api/v1/collab/projects/ensure",
        headers=auth_hdr,
        json={
            "project_id": project_id,
            "name": "Marketplace Platform",
            "project_description": "Storefront + Payments + Shipping",
            "request_text": analysis["request_text"],
            "archetype_id": "ecommerce",
            "archetype_label": "E-Commerce Website",
            "selected_feature_ids": [
                "product_listings",
                "shopping_cart",
                "payment_gateway_integration",
                "delivery_partner_integration",
            ],
            "analysis": modified_analysis,
            "completeness_percent": 78,
            "readiness_score": 76,
        },
    )
    assert ensure2.status_code == 200
    v3_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/versions",
        headers=auth_hdr,
        json={"label": "v3 Updated w/ UPI & Courier", "summary": "Incorporated client review feedback", "is_published": True},
    )
    assert v3_resp.status_code == 201
    v3_id = v3_resp.json()["id"]

    # Smart Scope Comparison v2 -> v3
    cmp_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/compare",
        headers=auth_hdr,
        json={"base_version_id": v2_id, "target_version_id": v3_id},
    )
    assert cmp_resp.status_code == 200
    cmp = cmp_resp.json()
    assert cmp["counts"]["added"] >= 1
    assert cmp["counts"]["modified"] >= 1
    assert any(r["requirement_id"] == "f-new-shipping" for r in cmp["added_requirements"])
    assert any(r["requirement_id"] == f0["id"] and r["requires_client_reapproval"] for r in cmp["modified_requirements"])
    assert len(cmp["impact_analysis"]["items_requiring_client_approval"]) >= 1
    assert any(d["name"] == "Courier Dispatch & Tracking Module" and d["change_type"] == "added" for d in cmp["changed_deliverables"])
    assert "Courier Dispatch" in cmp["markdown_report"]
    # No fabricated fixed dollar prices or exact hours
    assert "$" not in cmp["impact_analysis"]["approximate_effort_note"]

    # Export comparison PDF
    cmp_pdf = client.post("/api/v1/scope/compare/pdf", json=cmp)
    assert cmp_pdf.status_code == 200
    assert cmp_pdf.headers["content-type"] == "application/pdf"
    assert cmp_pdf.content[:4] == b"%PDF"

    # Restore v1 as a new non-destructive revision (v4) without overwriting published v2/v3
    rest_resp = client.post(
        f"/api/v1/collab/projects/{project_id}/versions/{v1_id}/restore",
        headers=auth_hdr,
    )
    assert rest_resp.status_code == 200
    rest_state = rest_resp.json()
    assert rest_state["current_version"] > v3_resp.json()["version_number"]
    assert any(v["id"] == v2_id and v["is_published"] for v in rest_state["versions"])
    assert any(v["id"] == v3_id and v["is_published"] for v in rest_state["versions"])
    assert len(rest_state["audit_logs"]) >= 4


@pytest.mark.asyncio
async def test_scope_comparison_optional_ai_summary():
    base_snap = {
        "analysis": {
            "findings": [
                {
                    "id": "r1",
                    "title": "Storefront UI",
                    "category": "feature",
                    "status": "confirmed",
                    "priority": "HIGH",
                    "explanation": "Product catalog UI.",
                    "source_phrase": "product catalog",
                    "collaboration_status": "approved",
                    "depends_on": [],
                }
            ],
            "deliverables": [],
        },
        "selected_feature_ids": ["product_listings"],
        "readiness_score": 50,
    }
    target_snap = {
        "analysis": {
            "findings": [
                {
                    "id": "r1",
                    "title": "Storefront UI",
                    "category": "feature",
                    "status": "confirmed",
                    "priority": "HIGH",
                    "explanation": "Product catalog UI.",
                    "source_phrase": "product catalog",
                    "collaboration_status": "approved",
                    "depends_on": [],
                },
                {
                    "id": "r2",
                    "title": "Stripe Gateway",
                    "category": "integration",
                    "status": "confirmed",
                    "priority": "HIGH",
                    "explanation": "Payment processing integration.",
                    "source_phrase": "Stripe",
                    "collaboration_status": "pending_review",
                    "depends_on": ["r1"],
                },
            ],
            "deliverables": [],
        },
        "selected_feature_ids": ["product_listings", "payment_gateway_integration"],
        "readiness_score": 72,
    }
    provider = StubJsonProvider(
        [
            json.dumps(
                {
                    "executive_summary": "Stripe Payment Gateway integration was added, expanding backend payment scope.",
                    "complexity_impact": "Introduces webhook and payment security handling.",
                }
            )
        ]
    )
    settings = Settings(ai_provider="gemini", ai_api_key="test-key")
    res = await compare_project_versions(
        project_id="p-demo",
        project_name="Demo Store",
        base_num=1,
        base_label="v1",
        base_snap=base_snap,
        target_num=2,
        target_label="v2",
        target_snap=target_snap,
        settings=settings,
        provider_override=provider,
    )
    assert res.impact_analysis.summary_mode == "llm+rules"
    assert "Stripe Payment Gateway" in res.impact_analysis.executive_summary
    assert res.impact_analysis.readiness_delta == 22
