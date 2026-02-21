"""Daily research crawl — Temporal workflow.

Orchestrates the full daily crawl cycle:
1. Crawl all configured sources (Reddit, RSS, Scholar, News, YouTube).
2. Deduplicate by URL.
3. Batch-analyse items with the Researcher agent (Haiku for speed).
4. Embed and index results in Qdrant.

Usage
-----
Schedule via Temporal (e.g. daily at 03:00 UTC) or trigger manually::

    from temporalio.client import Client
    client = await Client.connect("localhost:7233")
    await client.start_workflow(
        DailyCrawlWorkflow.run,
        {"subreddits": ["CreatorEconomy"], "keywords": ["burnout"]},
        id="daily-crawl-2026-02-21",
        task_queue="genesis-task-queue",
    )
"""

import logging
import uuid
from datetime import timedelta
from typing import Any

from temporalio import activity, workflow
from temporalio.common import RetryPolicy

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Retry policy shared across activities
# ---------------------------------------------------------------------------
_DEFAULT_RETRY = RetryPolicy(
    initial_interval=timedelta(seconds=5),
    backoff_coefficient=2.0,
    maximum_interval=timedelta(minutes=2),
    maximum_attempts=3,
)


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------


@activity.defn
async def crawl_all_sources(config: dict[str, Any]) -> list[dict[str, Any]]:
    """Instantiate all crawlers, run them, and deduplicate by URL.

    Parameters (inside *config*)
    -----------------------------
    subreddits : list[str]
    keywords : list[str]
    feed_urls : list[str]
    scholar_queries : list[str]
    news_keywords : list[str]
    news_categories : list[str] | None
    youtube_category_ids : list[str] | None
    youtube_region : str
    """
    from ..crawlers.news import NewsCrawler
    from ..crawlers.reddit import RedditCrawler
    from ..crawlers.rss import RssCrawler
    from ..crawlers.scholar import ScholarCrawler
    from ..crawlers.youtube_trending import YouTubeTrendingCrawler

    activity.logger.info("Starting crawl_all_sources with config keys: %s", list(config.keys()))

    all_items = []

    # --- Reddit ---
    reddit = RedditCrawler()
    reddit_items = await reddit.crawl(
        subreddits=config.get("subreddits", []),
        keywords=config.get("keywords", []),
        limit=config.get("reddit_limit", 50),
    )
    all_items.extend(reddit_items)

    # --- RSS ---
    rss = RssCrawler()
    rss_items = await rss.crawl(
        feed_urls=config.get("feed_urls", []),
        keywords=config.get("keywords"),
    )
    all_items.extend(rss_items)

    # --- Scholar ---
    scholar = ScholarCrawler()
    scholar_items = await scholar.crawl(
        queries=config.get("scholar_queries", []),
        limit=config.get("scholar_limit", 20),
    )
    all_items.extend(scholar_items)

    # --- News ---
    news = NewsCrawler()
    news_items = await news.crawl(
        keywords=config.get("news_keywords", config.get("keywords", [])),
        categories=config.get("news_categories"),
        limit=config.get("news_limit", 30),
    )
    all_items.extend(news_items)

    # --- YouTube Trending ---
    yt = YouTubeTrendingCrawler()
    yt_items = await yt.crawl(
        category_ids=config.get("youtube_category_ids"),
        region=config.get("youtube_region", "US"),
        limit=config.get("youtube_limit", 50),
    )
    all_items.extend(yt_items)

    # --- Deduplicate by URL ---
    seen_urls: set[str] = set()
    unique: list[dict[str, Any]] = []
    for item in all_items:
        url = item.source_url
        if url not in seen_urls:
            seen_urls.add(url)
            unique.append({
                "source_url": item.source_url,
                "source_type": item.source_type,
                "title": item.title,
                "content": item.content,
                "metadata": item.metadata,
                "crawled_at": item.crawled_at.isoformat(),
            })

    activity.logger.info(
        "Crawl complete: %d total items, %d unique after dedup",
        len(all_items),
        len(unique),
    )
    return unique


@activity.defn
async def analyze_and_index(
    params: dict[str, Any],
) -> dict[str, Any]:
    """Batch-analyse crawled items with the Researcher agent and index in Qdrant.

    Parameters (inside *params*)
    ----------------------------
    items : list[dict]
        Serialised ``RawItem`` dicts from ``crawl_all_sources``.
    creator_vision_json : dict
        The creator's vision document (passed as cached context).
    """
    import anthropic

    from ..agents.researcher import ResearcherAgent
    from ..claude.client import get_client
    from ..vector.qdrant_client import get_qdrant

    items: list[dict[str, Any]] = params.get("items", [])
    creator_vision: dict[str, Any] = params.get("creator_vision_json", {})

    if not items:
        activity.logger.info("No items to analyse.")
        return {"indexed": 0, "errors": 0}

    activity.logger.info("Analysing and indexing %d items ...", len(items))

    client = get_client()
    researcher = ResearcherAgent(client=client)
    qdrant = get_qdrant()
    qdrant.ensure_collections()

    indexed = 0
    errors = 0

    # Process items in small batches to avoid overwhelming the API
    batch_size = 5
    for i in range(0, len(items), batch_size):
        batch = items[i : i + batch_size]

        for item in batch:
            try:
                # Use the categorize method (Haiku — fast and cheap)
                categorised = await researcher.categorize([{"content": item.get("content", "")}])
                category = "unknown"
                tags: list[str] = []
                if isinstance(categorised, list) and categorised:
                    category = categorised[0].get("category", "unknown")
                    tags = categorised[0].get("tags", [])

                # Generate a stable ID from the URL
                item_id = str(uuid.uuid5(uuid.NAMESPACE_URL, item["source_url"]))

                # Build payload for Qdrant
                metadata = {
                    "source_url": item["source_url"],
                    "source_type": item["source_type"],
                    "title": item["title"],
                    "category": category,
                    "tags": tags,
                    "crawled_at": item.get("crawled_at", ""),
                    **(item.get("metadata", {})),
                }

                # Index in Qdrant
                text_for_embedding = f"{item['title']}\n\n{item.get('content', '')}"
                qdrant.upsert_research_item(
                    id=item_id,
                    text=text_for_embedding,
                    metadata=metadata,
                )
                indexed += 1

            except Exception:
                activity.logger.exception(
                    "Failed to analyse/index item: %s", item.get("source_url", "?")
                )
                errors += 1

        # Heartbeat so Temporal knows we're still alive
        activity.heartbeat(f"Processed {min(i + batch_size, len(items))}/{len(items)}")

    activity.logger.info("Indexing complete: %d indexed, %d errors", indexed, errors)
    return {"indexed": indexed, "errors": errors}


# ---------------------------------------------------------------------------
# Workflow
# ---------------------------------------------------------------------------


@workflow.defn
class DailyCrawlWorkflow:
    """Daily research crawl workflow.

    Sequences: crawl all sources -> analyse and index in Qdrant.
    """

    @workflow.run
    async def run(self, config: dict[str, Any]) -> dict[str, Any]:
        """Execute the daily crawl pipeline.

        Parameters
        ----------
        config:
            Crawl configuration dict with keys for each crawler
            (subreddits, keywords, feed_urls, etc.) plus
            ``creator_vision_json``.
        """
        workflow.logger.info("Starting DailyCrawlWorkflow")

        # Step 1 — Crawl all sources
        crawled_items = await workflow.execute_activity(
            crawl_all_sources,
            config,
            start_to_close_timeout=timedelta(minutes=15),
            heartbeat_timeout=timedelta(minutes=3),
            retry_policy=_DEFAULT_RETRY,
        )

        if not crawled_items:
            workflow.logger.info("No items crawled. Workflow complete.")
            return {"crawled": 0, "indexed": 0, "errors": 0}

        # Step 2 — Analyse and index
        index_result = await workflow.execute_activity(
            analyze_and_index,
            {
                "items": crawled_items,
                "creator_vision_json": config.get("creator_vision_json", {}),
            },
            start_to_close_timeout=timedelta(minutes=30),
            heartbeat_timeout=timedelta(minutes=5),
            retry_policy=_DEFAULT_RETRY,
        )

        result = {
            "crawled": len(crawled_items),
            "indexed": index_result.get("indexed", 0),
            "errors": index_result.get("errors", 0),
        }
        workflow.logger.info("DailyCrawlWorkflow complete: %s", result)
        return result
