from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "BriefReady API"
    app_version: str = "1.0.0"
    app_env: str = "development"
    schema_version: str = "1.0"

    # Security & Privacy limits
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_request_chars: int = 10000
    max_request_body_bytes: int = 65536
    rate_limit_requests: int = 30
    rate_limit_window_seconds: int = 60

    # AI Provider settings (stateless, server-side only)
    ai_provider: str = "gemini"  # gemini | openai | openai_compatible | none
    ai_api_key: str = ""
    ai_model: str = "gemini-2.5-flash"
    ai_base_url: str = ""
    ai_timeout_seconds: float = 15.0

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


@lru_cache
def get_settings() -> Settings:
    return Settings()
