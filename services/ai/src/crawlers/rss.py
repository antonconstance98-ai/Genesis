"""RSS/Atom feed crawler.

Uses ``feedparser`` to parse arbitrary RSS/Atom feeds and optionally
filter entries by keyword presence in title or summary.
"""

import asyncio
import logging

from .base import BaseCrawler, RawItem

logger = logging.getLogger(__name__)


class RssCrawler(BaseCrawler):
    """Crawl RSS and Atom feeds, with optional keyword filtering."""

    async def crawl(
        self,
        *,
        feed_urls: list[str],
        keywords: list[str] | None = None,
    ) -> list[RawItem]:
        """Parse feeds and return matching items.

        Parameters
        ----------
        feed_urls:
            List of RSS/Atom feed URLs to fetch.
        keywords:
            If provided, only include entries where at least one keyword
            appears in the title or summary (case-insensitive).
            If ``None`` or empty, all entries are returned.

        Returns
        -------
        Deduplicated list of ``RawItem`` objects.
        """
        return await asyncio.to_thread(
            self._crawl_sync,
            feed_urls=feed_urls,
            keywords=keywords,
        )

    # ------------------------------------------------------------------
    # Sync implementation
    # ------------------------------------------------------------------

    @staticmethod
    def _crawl_sync(
        *,
        feed_urls: list[str],
        keywords: list[str] | None,
    ) -> list[RawItem]:
        try:
            import feedparser  # type: ignore[import-untyped]
        except ImportError:
            logger.error("feedparser is not installed. Run: pip install feedparser")
            return []

        kw_lower = [k.lower() for k in keywords] if keywords else []
        seen_urls: set[str] = set()
        items: list[RawItem] = []

        for url in feed_urls:
            try:
                feed = feedparser.parse(url)
                feed_title = feed.feed.get("title", url)

                for entry in feed.entries:
                    link = entry.get("link", "")
                    if not link or link in seen_urls:
                        continue

                    title = entry.get("title", "")
                    summary = entry.get("summary", "")

                    # Keyword filter (if keywords provided)
                    if kw_lower:
                        text_blob = f"{title} {summary}".lower()
                        if not any(kw in text_blob for kw in kw_lower):
                            continue

                    seen_urls.add(link)

                    # Extract published date
                    published = entry.get("published", entry.get("updated", ""))

                    # Extract author
                    author = entry.get("author", "")

                    items.append(
                        RawItem(
                            source_url=link,
                            source_type="rss",
                            title=title,
                            content=summary,
                            metadata={
                                "feed_title": feed_title,
                                "published_date": published,
                                "author": author,
                            },
                        )
                    )

            except Exception:
                logger.exception("Error parsing RSS feed: %s", url)

        logger.info("RSS crawl complete: %d items from %d feeds", len(items), len(feed_urls))
        return items
