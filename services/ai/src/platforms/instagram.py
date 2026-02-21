"""Instagram Analytics Integration.

Uses Instagram Graph API v22 to fetch media insights.

IMPORTANT:
- Uses unified ``views`` metric (NOT deprecated ``impressions``).
- IG API v21/v22 deprecation wave: ``impressions``, ``plays``,
  ``video_views`` are all deprecated.
- Retention curves are NOT available via API — manual input only.
- Rate limit: 200 requests per user per hour.
"""

import asyncio
import logging
import time
from typing import Any

import httpx

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
IG_GRAPH_BASE = "https://graph.instagram.com/v22.0"

# Rate limiting: 200 requests per user per hour
RATE_LIMIT_MAX = 200
RATE_LIMIT_WINDOW = 3600  # seconds (1 hour)


class InstagramClient:
    """Async client for Instagram Graph API v22."""

    def __init__(self, access_token: str) -> None:
        self._access_token = access_token
        self._client = httpx.AsyncClient(
            timeout=30.0,
            params={"access_token": access_token},
        )
        # Simple sliding-window rate limiter
        self._request_times: list[float] = []

    async def close(self) -> None:
        """Close the underlying HTTP client."""
        await self._client.aclose()

    # ------------------------------------------------------------------
    # Rate limiting
    # ------------------------------------------------------------------

    async def _enforce_rate_limit(self) -> None:
        """Enforce 200 requests/user/hour rate limit.

        Sleeps if we're at the limit until the oldest request falls
        outside the window.
        """
        now = time.monotonic()

        # Prune requests outside the current window
        self._request_times = [
            t for t in self._request_times if now - t < RATE_LIMIT_WINDOW
        ]

        if len(self._request_times) >= RATE_LIMIT_MAX:
            # Wait until the oldest request expires
            wait_time = RATE_LIMIT_WINDOW - (now - self._request_times[0])
            if wait_time > 0:
                logger.info(
                    "Instagram rate limit reached. Sleeping %.1fs ...",
                    wait_time,
                )
                await asyncio.sleep(wait_time)
                # Prune again after sleeping
                now = time.monotonic()
                self._request_times = [
                    t for t in self._request_times if now - t < RATE_LIMIT_WINDOW
                ]

        self._request_times.append(time.monotonic())

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    async def _get(
        self,
        url: str,
        params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """Issue a rate-limited GET request."""
        await self._enforce_rate_limit()
        resp = await self._client.get(url, params=params or {})
        resp.raise_for_status()
        return resp.json()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def get_media_list(
        self,
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        """Fetch recent media for the authenticated user.

        Uses GET /me/media with fields for id, caption, media_type,
        timestamp, permalink, and the unified ``views`` metric.
        """
        media: list[dict[str, Any]] = []
        url = f"{IG_GRAPH_BASE}/me/media"
        params: dict[str, Any] = {
            "fields": "id,caption,media_type,timestamp,permalink,like_count,comments_count",
            "limit": min(limit, 50),  # API max per page
        }

        while len(media) < limit:
            data = await self._get(url, params)
            items = data.get("data", [])
            media.extend(items)

            # Pagination
            paging = data.get("paging", {})
            next_url = paging.get("next")
            if not next_url or len(items) == 0:
                break
            url = next_url
            params = {}  # next_url includes all params

        return media[:limit]

    async def get_media_insights(
        self,
        media_id: str,
    ) -> dict[str, Any]:
        """Fetch insights for a single media item.

        Uses the unified ``views`` metric instead of deprecated
        ``impressions`` or ``video_views``.
        """
        try:
            data = await self._get(
                f"{IG_GRAPH_BASE}/{media_id}/insights",
                {
                    "metric": "views,reach,likes,comments,shares,saved",
                },
            )

            metrics: dict[str, Any] = {"mediaId": media_id}
            for item in data.get("data", []):
                name = item.get("name", "")
                values = item.get("values", [{}])
                value = values[0].get("value", 0) if values else 0
                metrics[name] = value

            return metrics

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch insights for media=%s: %s",
                media_id,
                exc.response.status_code,
            )
            return {"mediaId": media_id, "error": str(exc)}

    async def get_reel_insights(
        self,
        media_id: str,
    ) -> dict[str, Any]:
        """Fetch reel-specific insights.

        Metrics: views, reach, likes, comments, shares, saves, plays,
        ig_reels_avg_watch_time.
        """
        try:
            data = await self._get(
                f"{IG_GRAPH_BASE}/{media_id}/insights",
                {
                    "metric": "views,reach,likes,comments,shares,saved,plays,ig_reels_avg_watch_time",
                },
            )

            metrics: dict[str, Any] = {"mediaId": media_id, "mediaType": "reel"}
            for item in data.get("data", []):
                name = item.get("name", "")
                values = item.get("values", [{}])
                value = values[0].get("value", 0) if values else 0
                metrics[name] = value

            return metrics

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch reel insights for media=%s: %s",
                media_id,
                exc.response.status_code,
            )
            return {"mediaId": media_id, "mediaType": "reel", "error": str(exc)}

    async def get_story_insights(
        self,
        media_id: str,
    ) -> dict[str, Any]:
        """Fetch story-specific insights.

        Metrics: views, reach, taps_forward, taps_back, exits.
        """
        try:
            data = await self._get(
                f"{IG_GRAPH_BASE}/{media_id}/insights",
                {
                    "metric": "views,reach,taps_forward,taps_back,exits",
                },
            )

            metrics: dict[str, Any] = {"mediaId": media_id, "mediaType": "story"}
            for item in data.get("data", []):
                name = item.get("name", "")
                values = item.get("values", [{}])
                value = values[0].get("value", 0) if values else 0
                metrics[name] = value

            return metrics

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch story insights for media=%s: %s",
                media_id,
                exc.response.status_code,
            )
            return {"mediaId": media_id, "mediaType": "story", "error": str(exc)}
