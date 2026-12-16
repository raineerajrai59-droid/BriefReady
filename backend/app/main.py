from collections import defaultdict, deque
import time
from typing import Deque, Dict

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.auth_routes import router as auth_router
from app.api.collaboration_routes import router as collaboration_router
from app.api.routes import router as api_v1_router
from app.api.workspace_routes import router as workspace_router
from app.config.settings import get_settings
from app.db.database import init_db
from app.discovery.discovery_engine import warm_discovery_caches
from app.rules.rule_scanner import load_checklists_config, load_vague_terms_config


class SlidingWindowRateLimiter:
    """In-memory stateless sliding window limiter with bounded key pruning."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._ops = 0

    def check(self, client_key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        self._ops += 1
        if self._ops % 250 == 0:
            stale = [k for k, q in self._hits.items() if not q or q[-1] < cutoff]
            for k in stale:
                del self._hits[k]
        bucket = self._hits[client_key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
            return False, retry_after
        bucket.append(now)
        return True, 0


def _resolve_client_ip(request: Request) -> str:
    """Resolve client IP cleanly behind Render/reverse proxies without trusting malformed headers."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first and len(first) <= 64:
            return first
    real_ip = request.headers.get("x-real-ip")
    if real_ip and len(real_ip.strip()) <= 64:
        return real_ip.strip()
    return request.client.host if request.client else "unknown"


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="BriefReady API",
        description=(
            "Stateless AI + deterministic verification backend for turning unclear client "
            "requests into verified project briefs. Never stores request text."
        ),
        version=settings.app_version,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(GZipMiddleware, minimum_size=512)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Guest-Owner-Key"],
        max_age=3600,
    )

    app.state.db_path = init_db(settings.database_path)
    load_vague_terms_config()
    load_checklists_config()
    warm_discovery_caches()

    rate_limiter = SlidingWindowRateLimiter(
        max_requests=settings.rate_limit_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )
    app.state.rate_limiter = rate_limiter

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal server error occurred. Please retry cleanly."},
        )

    @app.middleware("http")
    async def security_and_limits_middleware(request: Request, call_next) -> Response:
        # Enforce request body size limit before parsing
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > settings.max_request_body_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Request payload exceeds maximum allowed size."},
                    )
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})

        # Rate limit write mutations and public token probes per resolved client IP
        is_mutation = request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path.startswith("/api/v1/")
        is_public_token_probe = request.method == "GET" and request.url.path.startswith("/api/v1/public/shares/")
        if is_mutation or is_public_token_probe:
            client_ip = _resolve_client_ip(request)
            allowed, retry_after = rate_limiter.check(client_ip)
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    headers={"Retry-After": str(retry_after)},
                    content={"detail": "Too many requests. Please wait a moment and try again."},
                )

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if settings.app_env.lower() == "production":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        if request.url.path.startswith("/api/") and "cache-control" not in {k.lower() for k in response.headers}:
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/", include_in_schema=False)
    async def root_status() -> dict:
        return {"service": settings.app_name, "status": "ok", "version": settings.app_version}

    @app.get("/healthz", include_in_schema=False)
    async def healthz() -> dict:
        return {"status": "ok"}

    app.include_router(api_v1_router)
    app.include_router(auth_router)
    app.include_router(workspace_router)
    app.include_router(collaboration_router)
    return app


app = create_app()
