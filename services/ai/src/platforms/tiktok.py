"""TikTok Analytics Integration.

Uses TikTok Content API for video listing and insights.

IMPORTANT:
- Rate limit: 6 requests per minute — enforced strictly.
- Retention curves are NOT available via API — manual input only.
- TikTok has 3 separate APIs with different access levels and
  unpredictable approval timelines.
- Consider Phyllo as an aggregator alternative if direct API
  integration becomes too difficult.
- Keep this integration lean.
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
TIKTOK_API_BASE = "https://open.tiktokapis.com/v2"

# Rate limiting: 6 requests per minute
RATE_LIMIT_MAX = 6
RATE_LIMIT_WINDOW = 60  # seconds


class TikTokClient:
    """Async client for TikTok Content API."""

    def __init__(self, access_token: str) -> None:
        self._access_token = access_token
        self._client = httpx.AsyncClient(
            timeout=30.0,
            headers={
                "Authorization": f"Bearer {access_token}",
                "Content-Type": "application/json",
            },
        )
        # Strict sliding-window rate limiter
        self._request_times: list[float] = []

    async def close(self) -> None:
        """Close the underlying HTTP client."""
        await self._client.aclose()

    # ------------------------------------------------------------------
    # Rate limiting
    # ------------------------------------------------------------------

    async def _enforce_rate_limit(self) -> None:
        """Enforce 6 requests/minute rate limit strictly.

        TikTok is the most restrictive platform API — exceeding the
        rate limit risks temporary bans.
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
                    "TikTok rate limit reached. Sleeping %.1fs ...",
                    wait_time,
                )
                await asyncio.sleep(wait_time)
                now = time.monotonic()
                self._request_times = [
                    t for t in self._request_times if now - t < RATE_LIMIT_WINDOW
                ]

        self._request_times.append(time.monotonic())

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    async def _post(
        self,
        url: str,
        body: dict[str, Any],
    ) -> dict[str, Any]:
        """Issue a rate-limited POST request."""
        await self._enforce_rate_limit()
        resp = await self._client.post(url, json=body)
        resp.raise_for_status()
        return resp.json()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def get_user_videos(
        self,
        cursor: int = 0,
        max_count: int = 20,
    ) -> dict[str, Any]:
        """Fetch videos for the authenticated user.

        Uses TikTok Content API POST /video/list endpoint.

        Returns a dict with ``videos`` list and ``cursor`` for pagination,
        plus ``has_more`` boolean.
        """
        try:
            data = await self._post(
                f"{TIKTOK_API_BASE}/video/list/",
                {
                    "max_count": min(max_count, 20),  # API max per page
                    "cursor": cursor,
                },
            )

            videos_data = data.get("data", {})
            videos = videos_data.get("videos", [])

            result: list[dict[str, Any]] = []
            for video in videos:
                result.append({
                    "videoId": video.get("id", ""),
                    "title": video.get("title", ""),
                    "createTime": video.get("create_time", 0),
                    "duration": video.get("duration", 0),
                    "views": video.get("view_count", 0),
                    "likes": video.get("like_count", 0),
                    "comments": video.get("comment_count", 0),
                    "shares": video.get("share_count", 0),
                })

            return {
                "videos": result,
                "cursor": videos_data.get("cursor", 0),
                "has_more": videos_data.get("has_more", False),
            }

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch TikTok videos: %s", exc.response.status_code
            )
            return {"videos": [], "cursor": 0, "has_more": False, "error": str(exc)}
        except Exception:
            logger.exception("Unexpected error fetching TikTok videos")
            return {"videos": [], "cursor": 0, "has_more": False, "error": "unexpected_error"}

    async def get_video_insights(
        self,
        video_id: str,
    ) -> dict[str, Any]:
        """Fetch insights for a single TikTok video.

        Returns views, likes, comments, shares, and average watch time
        where available.

        NOTE: Retention curves are NOT available via TikTok API.
        Use manual input for retention data.
        """
        try:
            data = await self._post(
                f"{TIKTOK_API_BASE}/video/query/",
                {
                    "filters": {
                        "video_ids": [video_id],
                    },
                    "fields": [
                        "id",
                        "title",
                        "view_count",
                        "like_count",
                        "comment_count",
                        "share_count",
                        "duration",
                    ],
                },
            )

            videos = data.get("data", {}).get("videos", [])
            if not videos:
                logger.warning("No data returned for TikTok video=%s", video_id)
                return {"videoId": video_id, "error": "not_found"}

            video = videos[0]
            return {
                "videoId": video.get("id", video_id),
                "title": video.get("title", ""),
                "views": video.get("view_count", 0),
                "likes": video.get("like_count", 0),
                "comments": video.get("comment_count", 0),
                "shares": video.get("share_count", 0),
                "duration": video.get("duration", 0),
                "avgWatchTime": None,  # Not available from this endpoint
            }

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch TikTok video insights for video=%s: %s",
                video_id,
                exc.response.status_code,
            )
            return {"videoId": video_id, "error": str(exc)}
        except Exception:
            logger.exception(
                "Unexpected error fetching TikTok insights for video=%s", video_id
            )
            return {"videoId": video_id, "error": "unexpected_error"}
