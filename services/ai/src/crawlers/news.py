"""News crawler — fetches articles from NewsAPI.org.

Requires the ``NEWS_API_KEY`` environment variable.  If the key is not
configured the crawler returns an empty list with a warning log.

API docs: https://newsapi.org/docs/endpoints/everything
"""

import logging
import os

import httpx

from .base import BaseCrawler, RawItem

logger = logging.getLogger(__name__)

_BASE_URL = "https://newsapi.org/v2/everything"


class NewsCrawler(BaseCrawler):
    """Search for news articles via NewsAPI.org."""

    async def crawl(
        self,
        *,
        keywords: list[str],
        categories: list[str] | None = None,
        limit: int = 30,
    ) -> list[RawItem]:
        """Fetch recent news articles matching keywords.

        Parameters
        ----------
        keywords:
            Search terms (joined with OR for a broad search).
        categories:
            Optional category filters (business, entertainment, general,
            health, science, sports, technology).  Currently used to
            annotate results; NewsAPI ``/everything`` does not directly
            support category filtering.
        limit:
            Maximum number of articles to return.

        Returns
        -------
        Deduplicated list of ``RawItem`` objects.
        """
        api_key = os.environ.get("NEWS_API_KEY", "")

        if not api_key:
            logger.warning(
                "NEWS_API_KEY not configured. Skipping news crawl."
            )
            return []

        query_str = " OR ".join(keywords)
        seen_urls: set[str] = set()
        items: list[RawItem] = []

        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(
                    _BASE_URL,
                    params={
                        "q": query_str,
                        "pageSize": min(limit, 100),  # NewsAPI max is 100
                        "sortBy": "publishedAt",
                        "language": "en",
                    },
                    headers={"X-Api-Key": api_key},
                )

                if response.status_code == 401:
                    logger.error("NewsAPI authentication failed. Check NEWS_API_KEY.")
                    return []

                if response.status_code == 429:
                    logger.warning("NewsAPI rate limit reached.")
                    return []

                response.raise_for_status()
                data = response.json()

                for article in data.get("articles", []):
                    url = article.get("url", "")
                    if not url or url in seen_urls:
                        continue

                    seen_urls.add(url)

                    # Build content from description + partial content
                    description = article.get("description", "") or ""
                    content_fragment = article.get("content", "") or ""
                    full_content = f"{description}\n\n{content_fragment}".strip()

                    source_name = ""
                    source_obj = article.get("source")
                    if isinstance(source_obj, dict):
                        source_name = source_obj.get("name", "")

                    items.append(
                        RawItem(
                            source_url=url,
                            source_type="news",
                            title=article.get("title", ""),
                            content=full_content,
                            metadata={
                                "source_name": source_name,
                                "category": categories[0] if categories else "",
                                "published_date": article.get("publishedAt", ""),
                            },
                        )
                    )

        except httpx.HTTPStatusError:
            logger.exception("NewsAPI HTTP error")
        except Exception:
            logger.exception("Error during news crawl")

        logger.info("News crawl complete: %d articles", len(items))
        return items
