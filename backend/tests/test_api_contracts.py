from fastapi.testclient import TestClient

from app.main import create_app


def test_health_endpoint():
    app = create_app()
    client = TestClient(app)
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["schema_version"] == "1.0"
    assert "ai_api_key" not in data


def test_analyze_endpoint_contract_and_error_handling():
    app = create_app()
    client = TestClient(app)

    # Empty request returns 400
    bad = client.post("/api/v1/analyze", json={"request_text": "   "})
    assert bad.status_code == 400

    # Valid request returns full contract
    ok = client.post(
        "/api/v1/analyze",
        json={
            "request_text": "Create an online store with product pages, payment integration and a clean design.",
            "project_type_hint": "ecommerce",
        },
    )
    assert ok.status_code == 200
    body = ok.json()
    for key in ["project_type", "findings", "questions", "brief", "deliverables", "meta"]:
        assert key in body
    assert body["project_type"] == "ecommerce"
    assert body["meta"]["schema_version"] == "1.0"
    assert ok.headers["cache-control"] == "no-store"


def test_export_pdf_endpoint_returns_valid_pdf_bytes():
    app = create_app()
    client = TestClient(app)
    analysis = client.post(
        "/api/v1/analyze",
        json={"request_text": "Build a modern website for my restaurant quickly."},
    ).json()

    pdf_resp = client.post(
        "/api/v1/export/pdf",
        json={
            "project_type_label": analysis["brief"]["project_type_label"],
            "banner": analysis["brief"]["banner"],
            "sections": analysis["brief"]["sections"],
            "questions": analysis["questions"],
            "deliverables": analysis["deliverables"],
        },
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF")


def test_rate_limiter_enforces_limit():
    app = create_app()
    app.state.rate_limiter.max_requests = 2
    client = TestClient(app)

    assert client.post("/api/v1/analyze", json={"request_text": "Build a website"}).status_code == 200
    assert client.post("/api/v1/analyze", json={"request_text": "Build a website"}).status_code == 200
    limited = client.post("/api/v1/analyze", json={"request_text": "Build a website"})
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers
