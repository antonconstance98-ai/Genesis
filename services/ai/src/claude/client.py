"""Anthropic client factory.

Provides a single shared client instance so connection pooling is reused
across the service lifetime.
"""

from functools import lru_cache

import anthropic

from ..config import get_settings


@lru_cache(maxsize=1)
def get_client() -> anthropic.Anthropic:
    """Return a cached Anthropic client configured from application settings."""
    settings = get_settings()
    return anthropic.Anthropic(api_key=settings.anthropic_api_key)
