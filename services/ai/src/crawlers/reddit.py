"""Reddit crawler — fetches hot/new posts from subreddits.

Uses praw (sync) for Reddit API access.  If asyncpraw is available it will
be preferred, but the sync fallback works inside ``asyncio.to_thread``.

Required environment variables
------------------------------
REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_USER_AGENT
"""

import asyncio
import logging
import os

from .base import BaseCrawler, RawItem

logger = logging.getLogger(__name__)


class RedditCrawler(BaseCrawler):
    """Crawl Reddit for posts matching keywords in specified subreddits."""

    async def crawl(
        self,
        *,
        subreddits: list[str],
        keywords: list[str],
        limit: int = 50,
    ) -> list[RawItem]:
        """Fetch hot and new posts from *subreddits*, filtered by *keywords*.

        Parameters
        ----------
        subreddits:
            List of subreddit names (without ``r/`` prefix).
        keywords:
            Only include posts whose title or selftext contains at least one
            of these keywords (case-insensitive).
        limit:
            Max posts to fetch per subreddit per listing (hot + new).

        Returns
        -------
        Deduplicated list of ``RawItem`` objects.
        """
        client_id = os.environ.get("REDDIT_CLIENT_ID", "")
        client_secret = os.environ.get("REDDIT_CLIENT_SECRET", "")
        user_agent = os.environ.get("REDDIT_USER_AGENT", "genesis-crawler/0.1")

        if not client_id or not client_secret:
            logger.warning(
                "Reddit credentials not configured (REDDIT_CLIENT_ID / "
                "REDDIT_CLIENT_SECRET). Skipping Reddit crawl."
            )
            return []

        # Run the blocking praw calls in a thread to stay non-blocking
        return await asyncio.to_thread(
            self._crawl_sync,
            client_id=client_id,
            client_secret=client_secret,
            user_agent=user_agent,
            subreddits=subreddits,
            keywords=keywords,
            limit=limit,
        )

    # ------------------------------------------------------------------
    # Sync implementation (runs inside asyncio.to_thread)
    # ------------------------------------------------------------------

    @staticmethod
    def _crawl_sync(
        *,
        client_id: str,
        client_secret: str,
        user_agent: str,
        subreddits: list[str],
        keywords: list[str],
        limit: int,
    ) -> list[RawItem]:
        try:
            import praw  # type: ignore[import-untyped]
        except ImportError:
            logger.error("praw is not installed. Run: pip install praw")
            return []

        reddit = praw.Reddit(
            client_id=client_id,
            client_secret=client_secret,
            user_agent=user_agent,
        )

        seen_urls: set[str] = set()
        items: list[RawItem] = []
        kw_lower = [k.lower() for k in keywords]

        for sub_name in subreddits:
            try:
                subreddit = reddit.subreddit(sub_name)

                # Fetch both hot and new listings
                for listing_fn in (subreddit.hot, subreddit.new):
                    for post in listing_fn(limit=limit):
                        url = f"https://reddit.com{post.permalink}"
                        if url in seen_urls:
                            continue

                        title_lower = (post.title or "").lower()
                        selftext_lower = (post.selftext or "").lower()
                        text_blob = f"{title_lower} {selftext_lower}"

                        # Keyword filter
                        if not any(kw in text_blob for kw in kw_lower):
                            continue

                        seen_urls.add(url)
                        items.append(
                            RawItem(
                                source_url=url,
                                source_type="reddit",
                                title=post.title or "",
                                content=post.selftext or "",
                                metadata={
                                    "subreddit": sub_name,
                                    "score": post.score,
                                    "num_comments": post.num_comments,
                                    "author": str(post.author) if post.author else "",
                                },
                            )
                        )
            except Exception:
                logger.exception("Error crawling r/%s", sub_name)

        logger.info("Reddit crawl complete: %d items from %d subreddits", len(items), len(subreddits))
        return items
