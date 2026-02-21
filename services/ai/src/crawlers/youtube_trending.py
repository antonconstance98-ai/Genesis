"""YouTube trending videos crawler.

Uses the YouTube Data API v3 ``videos.list`` endpoint with
``chart=mostPopular`` to fetch trending videos.  This costs only **1 unit
per call** (vs 100 units for ``search.list``).

Requires the ``YOUTUBE_API_KEY`` environment variable.

API docs: https://developers.google.com/youtube/v3/docs/videos/list
"""

import logging
import os

import httpx

from .base import BaseCrawler, RawItem

logger = logging.getLogger(__name__)

_BASE_URL = "https://www.googleapis.com/youtube/v3/videos"


class YouTubeTrendingCrawler(BaseCrawler):
    """Fetch trending / most-popular YouTube videos."""

    async def crawl(
        self,
        *,
        category_ids: list[str] | None = None,
        region: str = "US",
        limit: int = 50,
    ) -> list[RawItem]:
        """Get trending videos from YouTube.

        Parameters
        ----------
        category_ids:
            Optional YouTube video category IDs to filter by.
            If provided, a separate API call is made per category.
            If ``None``, fetches trending across all categories.
        region:
            ISO 3166-1 alpha-2 region code (default ``"US"``).
        limit:
            Maximum number of videos to return per category.
            YouTube caps ``maxResults`` at 50.

        Returns
        -------
        Deduplicated list of ``RawItem`` objects.
        """
        api_key = os.environ.get("YOUTUBE_API_KEY", "")

        if not api_key:
            logger.warning(
                "YOUTUBE_API_KEY not configured. Skipping YouTube trending crawl."
            )
            return []

        seen_ids: set[str] = set()
        items: list[RawItem] = []

        # Determine which category iterations to make
        categories_to_fetch = category_ids if category_ids else [None]

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                for cat_id in categories_to_fetch:
                    params: dict[str, str | int] = {
                        "part": "snippet,statistics",
                        "chart": "mostPopular",
                        "regionCode": region,
                        "maxResults": min(limit, 50),
                        "key": api_key,
                    }
                    if cat_id is not None:
                        params["videoCategoryId"] = cat_id

                    response = await client.get(_BASE_URL, params=params)

                    if response.status_code == 403:
                        logger.error(
                            "YouTube API quota exceeded or key invalid "
                            "(HTTP 403). Check YOUTUBE_API_KEY."
                        )
                        return items  # Return what we have so far

                    if response.status_code == 400:
                        logger.warning(
                            "YouTube API bad request for category %s — skipping.",
                            cat_id,
                        )
                        continue

                    response.raise_for_status()
                    data = response.json()

                    for video in data.get("items", []):
                        video_id = video.get("id", "")
                        if not video_id or video_id in seen_ids:
                            continue

                        seen_ids.add(video_id)

                        snippet = video.get("snippet", {})
                        stats = video.get("statistics", {})

                        items.append(
                            RawItem(
                                source_url=f"https://www.youtube.com/watch?v={video_id}",
                                source_type="youtube",
                                title=snippet.get("title", ""),
                                content=snippet.get("description", ""),
                                metadata={
                                    "channel_title": snippet.get("channelTitle", ""),
                                    "view_count": int(stats.get("viewCount", 0)),
                                    "like_count": int(stats.get("likeCount", 0)),
                                    "comment_count": int(stats.get("commentCount", 0)),
                                    "category_id": snippet.get("categoryId", ""),
                                },
                            )
                        )

        except httpx.HTTPStatusError:
            logger.exception("YouTube API HTTP error")
        except Exception:
            logger.exception("Error during YouTube trending crawl")

        logger.info("YouTube trending crawl complete: %d videos", len(items))
        return items
