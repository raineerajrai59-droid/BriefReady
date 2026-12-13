import sqlite3
from pathlib import Path

from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.db.database import init_db
from app.main import create_app


def _make_client(tmp_path: Path) -> tuple[TestClient, str]:
    db_file = str(tmp_path / "test_briefready.db")
    app = create_app()
    app.state.db_path = init_db(db_file)
    return TestClient(app), db_file


def test_guest_stateless_analysis_and_relationship_traceability(tmp_path: Path):
    client, _ = _make_client(tmp_path)

    resp = client.post(
        "/api/v1/analyze",
        json={
            "request_text": "Create an online store with product pages, payment integration and a clean design.",
            "project_type_hint": "ecommerce",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    findings = body["findings"]
    assert len(findings) > 2

    # Verify deterministic relationship builder populated traceability & graph links
    root_count = sum(1 for f in findings if f["parent_id"] is None)
    assert root_count == 1
    assert all(isinstance(f["depends_on"], list) for f in findings)
    assert all(bool(f["reasoning"]) for f in findings)

    missing_items = [f for f in findings if f["status"] == "missing"]
    assert len(missing_items) > 0
    for m in missing_items:
        assert m["source_type"] == "checklist_inference"
        assert m["evidence"] is None
        assert m["source_phrase"] == "Not specified in the original request."


def test_register_login_protected_routes_and_logout(tmp_path: Path):
    client, db_file = _make_client(tmp_path)

    # Protected route without token returns 401
    unauth = client.get("/api/v1/auth/me")
    assert unauth.status_code == 401
    assert client.get("/api/v1/projects").status_code == 401

    # Validation checks on registration
    bad_terms = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alex Morgan",
            "email": "alex@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_terms": False,
        },
    )
    assert bad_terms.status_code == 400

    mismatch = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alex Morgan",
            "email": "alex@example.com",
            "password": "Password123",
            "confirm_password": "Password999",
            "accept_terms": True,
        },
    )
    assert mismatch.status_code == 400

    # Valid registration creates user + default workspace + hashed password
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alex Morgan",
            "email": "Alex@Example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    reg_body = reg.json()
    assert reg_body["user"]["email"] == "alex@example.com"
    assert len(reg_body["workspaces"]) == 1
    assert reg_body["workspaces"][0]["name"] == "Personal Workspace"
    token = reg_body["access_token"]

    # Password in SQLite must be hashed, never plaintext
    conn = sqlite3.connect(db_file)
    pw_hash = conn.execute("SELECT password_hash FROM users WHERE email = 'alex@example.com'").fetchone()[0]
    conn.close()
    assert pw_hash.startswith("pbkdf2_sha256$")
    assert "Password123" not in pw_hash

    # Duplicate email fails with 409
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alex Two",
            "email": "alex@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_terms": True,
        },
    )
    assert dup.status_code == 409

    # Protected /me works with bearer token
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["full_name"] == "Alex Morgan"

    # Logout invalidates token
    logout = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout.status_code == 200
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401

    # Login wrong password -> 401; correct password -> 200
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@example.com", "password": "WrongPassword1", "remember_me": False},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@example.com", "password": "Password123", "remember_me": True},
    )
    assert good_login.status_code == 200
    assert good_login.json()["remember_me"] is True


def test_workspaces_projects_versions_and_guest_migration(tmp_path: Path):
    client, _ = _make_client(tmp_path)

    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Jordan Lee",
            "email": "jordan@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_terms": True,
        },
    ).json()
    headers = {"Authorization": f"Bearer {reg['access_token']}"}

    # Create workspace
    ws = client.post(
        "/api/v1/workspaces",
        json={"name": "Client Agency", "description": "External client briefs"},
        headers=headers,
    )
    assert ws.status_code == 201
    ws_id = ws.json()["id"]

    # Import guest projects into workspace cleanly
    imp = client.post(
        "/api/v1/projects/import",
        json={
            "workspace_id": ws_id,
            "projects": [
                {
                    "id": "guest-local-1",
                    "name": "Bistro Delivery App",
                    "project_description": "Guest snapshot",
                    "request_text": "Build a restaurant website with online ordering.",
                    "project_type_hint": "website",
                    "archetype_id": "restaurant_website",
                    "archetype_label": "Restaurant Website",
                    "selected_feature_ids": ["business_website", "online_ordering"],
                    "custom_features": [],
                    "day_rate_usd": 400,
                    "completeness_percent": 65,
                    "readiness_score": 68,
                    "confirmed_count": 2,
                    "unclear_count": 1,
                    "missing_count": 4,
                    "comments": {"f-1": [{"id": "c-1", "author": "Guest", "text": "Verify menu format", "created_at": "2026-01-01"}]},
                    "documents": [{"id": "doc-1", "title": "Initial Brief", "version": 1}],
                }
            ],
        },
        headers=headers,
    )
    assert imp.status_code == 200
    imported = imp.json()
    assert len(imported) == 1
    proj_id = imported[0]["id"]
    assert proj_id != "guest-local-1"
    assert imported[0]["workspace_id"] == ws_id
    assert imported[0]["version"] == 1

    # Update project creates version 2
    upd = client.put(
        f"/api/v1/projects/{proj_id}",
        json={
            "workspace_id": ws_id,
            "name": "Bistro Delivery App v2",
            "request_text": "Build a restaurant website with online ordering.",
            "completeness_percent": 82,
            "readiness_score": 80,
            "confirmed_count": 4,
            "unclear_count": 0,
            "missing_count": 2,
            "version_label": "Resolved timeline & payment questions",
        },
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["version"] == 2

    versions = client.get(f"/api/v1/projects/{proj_id}/versions", headers=headers)
    assert versions.status_code == 200
    assert len(versions.json()) == 2
    assert versions.json()[0]["version_number"] == 2

    # Change password works cleanly
    chg = client.post(
        "/api/v1/auth/change-password",
        json={
            "current_password": "Password123",
            "new_password": "NewPassword456",
            "confirm_password": "NewPassword456",
        },
        headers=headers,
    )
    assert chg.status_code == 200

    # Forgot password returns honest smtp_configured=False when SMTP is unset
    fp = client.post("/api/v1/auth/forgot-password", json={"email": "jordan@example.com"})
    assert fp.status_code == 200
    assert fp.json()["smtp_configured"] is False
    assert fp.json()["email_sent"] is False
