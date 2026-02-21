"""YouTube Analytics Integration.

Uses YouTube Data API v3 (videos.list, playlistItems.list) and
YouTube Analytics API (reports.query) to fetch video stats and
retention curves.

IMPORTANT:
- Never use search.list (100 units per call).
- Always use videos.list (1 unit per call) and batch up to 50 IDs.
- Use ETags for conditional requests to minimise quota usage.
"""

import logging
from typing import Any

import httpx

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
YT_DATA_BASE = "https://www.googleapis.com/youtube/v3"
YT_ANALYTICS_BASE = "https://youtubeanalytics.googleapis.com/v2"
BATCH_SIZE = 50  # Max IDs per videos.list call


class YouTubeClient:
    """Async client for YouTube Data API v3 and YouTube Analytics API."""

    def __init__(self, access_token: str) -> None:
        self._access_token = access_token
        self._etag_cache: dict[str, str] = {}
        self._client = httpx.AsyncClient(
            timeout=30.0,
            headers={"Authorization": f"Bearer {access_token}"},
        )

    async def close(self) -> None:
        """Close the underlying HTTP client."""
        await self._client.aclose()

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    async def _get(
        self,
        url: str,
        params: dict[str, Any],
        *,
        cache_key: str | None = None,
    ) -> dict[str, Any] | None:
        """Issue a GET request with optional ETag-based conditional fetch.

        Returns ``None`` when the server responds 304 Not Modified.
        """
        headers: dict[str, str] = {}
        if cache_key and cache_key in self._etag_cache:
            headers["If-None-Match"] = self._etag_cache[cache_key]

        resp = await self._client.get(url, params=params, headers=headers)

        if resp.status_code == 304:
            logger.debug("ETag cache hit for %s", cache_key)
            return None

        resp.raise_for_status()
        data: dict[str, Any] = resp.json()

        # Store ETag for future conditional requests
        etag = resp.headers.get("ETag") or data.get("etag")
        if cache_key and etag:
            self._etag_cache[cache_key] = etag

        return data

    # ------------------------------------------------------------------
    # Public API — Channel & Videos
    # ------------------------------------------------------------------

    async def get_channel_videos(
        self,
        channel_id: str,
        max_results: int = 50,
    ) -> list[dict[str, Any]]:
        """Fetch uploaded videos for a channel.

        Strategy:
        1. channels.list -> contentDetails.relatedPlaylists.uploads
        2. playlistItems.list to enumerate the uploads playlist
        3. videos.list to batch-fetch full statistics (50 per call)

        This avoids search.list (100 quota units) entirely.
        """
        # Step 1 — get the uploads playlist ID
        channel_data = await self._get(
            f"{YT_DATA_BASE}/channels",
            {"part": "contentDetails", "id": channel_id},
            cache_key=f"channel:{channel_id}",
        )
        if not channel_data:
            return []

        items = channel_data.get("items", [])
        if not items:
            logger.warning("No channel found for id=%s", channel_id)
            return []

        uploads_playlist_id = (
            items[0]
            .get("contentDetails", {})
            .get("relatedPlaylists", {})
            .get("uploads")
        )
        if not uploads_playlist_id:
            logger.warning("No uploads playlist for channel=%s", channel_id)
            return []

        # Step 2 — enumerate the uploads playlist
        video_ids: list[str] = []
        page_token: str | None = None

        while len(video_ids) < max_results:
            params: dict[str, Any] = {
                "part": "contentDetails",
                "playlistId": uploads_playlist_id,
                "maxResults": min(50, max_results - len(video_ids)),
            }
            if page_token:
                params["pageToken"] = page_token

            playlist_data = await self._get(
                f"{YT_DATA_BASE}/playlistItems",
                params,
            )
            if not playlist_data:
                break

            for item in playlist_data.get("items", []):
                vid = item.get("contentDetails", {}).get("videoId")
                if vid:
                    video_ids.append(vid)

            page_token = playlist_data.get("nextPageToken")
            if not page_token:
                break

        if not video_ids:
            return []

        # Step 3 — batch-fetch video stats
        return await self.get_video_stats(video_ids)

    async def get_video_stats(
        self,
        video_ids: list[str],
    ) -> list[dict[str, Any]]:
        """Batch fetch statistics for a list of video IDs.

        Splits into chunks of 50 (the API maximum per call).
        Each call costs only 1 quota unit.
        """
        results: list[dict[str, Any]] = []

        for i in range(0, len(video_ids), BATCH_SIZE):
            batch = video_ids[i : i + BATCH_SIZE]
            ids_str = ",".join(batch)

            data = await self._get(
                f"{YT_DATA_BASE}/videos",
                {
                    "part": "snippet,statistics,contentDetails",
                    "id": ids_str,
                },
                cache_key=f"videos:{ids_str[:80]}",
            )
            if not data:
                continue

            for item in data.get("items", []):
                stats = item.get("statistics", {})
                snippet = item.get("snippet", {})
                content_details = item.get("contentDetails", {})

                results.append({
                    "videoId": item["id"],
                    "title": snippet.get("title", ""),
                    "publishedAt": snippet.get("publishedAt", ""),
                    "duration": content_details.get("duration", ""),
                    "views": int(stats.get("viewCount", 0)),
                    "likes": int(stats.get("likeCount", 0)),
                    "comments": int(stats.get("commentCount", 0)),
                    "shares": 0,  # Not available from videos.list
                    "saves": 0,   # Not available from videos.list
                })

        return results

    async def get_retention_curve(
        self,
        video_id: str,
    ) -> list[float]:
        """Fetch the audience retention curve for a single video.

        Uses the YouTube Analytics API reports.query endpoint with:
        - dimensions=elapsedVideoTimeRatio
        - metrics=audienceWatchRatio,relativeRetentionPerformance

        Returns a list of ~100 data points representing the percentage
        of viewers still watching at each point in the video.
        """
        try:
            data = await self._get(
                f"{YT_ANALYTICS_BASE}/reports",
                {
                    "ids": "channel==MINE",
                    "startDate": "2000-01-01",
                    "endDate": "2099-12-31",
                    "dimensions": "elapsedVideoTimeRatio",
                    "metrics": "audienceWatchRatio,relativeRetentionPerformance",
                    "filters": f"video=={video_id}",
                    "sort": "elapsedVideoTimeRatio",
                },
                cache_key=f"retention:{video_id}",
            )
            if not data:
                return []

            rows = data.get("rows", [])
            # Each row: [elapsedVideoTimeRatio, audienceWatchRatio, relativeRetentionPerformance]
            # We return audienceWatchRatio (index 1) as the retention curve
            return [float(row[1]) for row in rows]

        except httpx.HTTPStatusError as exc:
            logger.warning(
                "Failed to fetch retention curve for video=%s: %s",
                video_id,
                exc.response.status_code,
            )
            return []
        except Exception:
            logger.exception("Unexpected error fetching retention for video=%s", video_id)
            return []

    async def get_video_analytics(
        self,
        video_id: str,
    ) -> dict[str, Any]:
        """Fetch combined stats + retention curve for a single video."""
        # Fetch stats
        stats_list = await self.get_video_stats([video_id])
        stats = stats_list[0] if stats_list else {}

        # Fetch retention curve
        retention = await self.get_retention_curve(video_id)

        return {
            **stats,
            "retention": retention,
            "retentionPointCount": len(retention),
        }
