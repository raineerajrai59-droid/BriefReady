import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.db.database import init_db
from app.main import create_app


def _make_isolated_client(tmp_path: Path) -> tuple[TestClient, str]:
    db_file = str(tmp_path / "reliability_test.db")
    app = create_app()
    app.state.db_path = init_db(db_file)
    return TestClient(app), db_file


def test_catalog_etag_gzip_and_security_headers(tmp_path: Path):
    client, _ = _make_isolated_client(tmp_path)

    # Fast health endpoints
    assert client.get("/").status_code == 200
    assert client.get("/healthz").json() == {"status": "ok"}

    h_resp = client.get("/api/v1/health")
    assert h_resp.status_code == 200
    assert h_resp.headers["x-content-type-options"] == "nosniff"
    assert h_resp.headers["x-frame-options"] == "DENY"
    assert h_resp.headers["referrer-policy"] == "no-referrer"
    assert "camera=()" in h_resp.headers["permissions-policy"]
    assert h_resp.headers["x-permitted-cross-domain-policies"] == "none"

    # Catalog ETag + GZip + public cache-control
    cat1 = client.get("/api/v1/features/catalog", headers={"Accept-Encoding": "gzip"})
    assert cat1.status_code == 200
    assert "etag" in cat1.headers
    assert "public" in cat1.headers["cache-control"]
    assert cat1.headers.get("content-encoding") == "gzip"
    data = cat1.json()
    assert len(data["features"]) >= 70

    # Conditional 304 check
    cat304 = client.get("/api/v1/features/catalog", headers={"If-None-Match": cat1.headers["etag"]})
    assert cat304.status_code == 304


def test_proxy_forwarded_rate_limiter_isolates_clients_and_protects_public_tokens(tmp_path: Path):
    db_file = str(tmp_path / "ratelimit_test.db")
    app = create_app()
    app.state.db_path = init_db(db_file)
    # Tighten limiter for fast deterministic verification
    app.state.rate_limiter.max_requests = 4
    client = TestClient(app)

    # Client A exhausts limit on invalid public share lookups (anti-enumeration)
    for _ in range(4):
        r = client.get(
            "/api/v1/public/shares/random-guess-token",
            headers={"X-Forwarded-For": "203.0.113.10"},
        )
        assert r.status_code == 404

    blocked_a = client.get(
        "/api/v1/public/shares/random-guess-token",
        headers={"X-Forwarded-For": "203.0.113.10"},
    )
    assert blocked_a.status_code == 429
    assert int(blocked_a.headers["retry-after"]) >= 1

    # Client B (different IP behind proxy) is NOT blocked by Client A's burst
    allowed_b = client.get(
        "/api/v1/public/shares/random-guess-token",
        headers={"X-Forwarded-For": "198.51.100.77"},
    )
    assert allowed_b.status_code == 404


def test_sqlite_wal_mode_and_concurrent_requests_load(tmp_path: Path):
    client, db_file = _make_isolated_client(tmp_path)

    # Verify WAL journal mode is enabled on file-backed SQLite DB
    with sqlite3.connect(db_file) as conn:
        mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
        assert str(mode).lower() == "wal"

    # Register user & run 24 mixed concurrent requests (health, catalog, analyze, project saves)
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Load Tester",
            "email": "load@briefready.dev",
            "password": "StrongPassword123!",
            "confirm_password": "StrongPassword123!",
            "accept_terms": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    def worker(i: int):
        t0 = time.perf_counter()
        mod = i % 4
        if mod == 0:
            r = client.get("/api/v1/health")
        elif mod == 1:
            r = client.get("/api/v1/features/catalog")
        elif mod == 2:
            r = client.post(
                "/api/v1/analyze",
                json={
                    "request_text": f"Build a clean booking web app #{i} with calendar slots.",
                    "project_type_hint": "website",
                },
            )
        else:
            r = client.post(
                "/api/v1/projects",
                headers=headers,
                json={
                    "name": f"Concurrent Project {i}",
                    "request_text": "Website with contact form.",
                    "archetype_id": "business_website",
                    "archetype_label": "Business Website",
                },
            )
        return r.status_code, (time.perf_counter() - t0) * 1000

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(worker, range(24)))

    statuses = [st for st, _ in results]
    assert all(st in (200, 201) for st in statuses), f"Unexpected statuses under load: {statuses}"

    health_times = [ms for (st, ms), idx in zip(results, range(24)) if idx % 4 == 0]
    assert max(health_times) < 1000.0
