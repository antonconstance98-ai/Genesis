"""Centralised configuration via pydantic-settings.

Reads from environment variables (and .env files when present).
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings — all values can be overridden via env vars."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Anthropic / AI ---------------------------------------------------
    anthropic_api_key: str = ""

    # --- Service authentication --------------------------------------------
    ai_service_api_key: str | None = None

    # --- Qdrant (vector search) --------------------------------------------
    qdrant_url: str = "http://localhost:6333"

    # --- Temporal (workflow orchestration) ----------------------------------
    temporal_address: str = "localhost:7233"

    # --- Redis (caching) ---------------------------------------------------
    redis_url: str = "redis://localhost:6379"

    # --- Reddit (crawler) ---------------------------------------------------
    reddit_client_id: str = ""
    reddit_client_secret: str = ""
    reddit_user_agent: str = "genesis-crawler/0.1"

    # --- News API (crawler) -------------------------------------------------
    news_api_key: str = ""

    # --- YouTube Data API (crawler) -----------------------------------------
    youtube_api_key: str = ""

    # --- PostgreSQL ---------------------------------------------------------
    database_url: str = ""


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance (parsed once at startup)."""
    return Settings()
