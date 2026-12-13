from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "BriefReady API"
    app_version: str = "1.1.0"
    app_env: str = "development"
    schema_version: str = "1.0"

    # Security & Privacy limits
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_request_chars: int = 10000
    max_request_body_bytes: int = 262144
    rate_limit_requests: int = 60
    rate_limit_window_seconds: int = 60

    # AI Provider settings (stateless, server-side only)
    ai_provider: str = "gemini"  # gemini | openai | openai_compatible | none
    ai_api_key: str = ""
    ai_model: str = "gemini-2.5-flash"
    ai_base_url: str = ""
    ai_timeout_seconds: float = 15.0

    # Persistence & Auth settings (optional cloud workspace storage via SQLite)
    database_path: str = "data/briefready.db"
    auth_session_hours: int = 24
    auth_remember_days: int = 30

    # Optional SMTP configuration for password reset emails
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "noreply@briefready.app"
    frontend_base_url: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def is_ai_configured(self) -> bool:
        return self.ai_provider.lower() != "none" and bool(self.ai_api_key.strip())

    @property
    def is_smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
