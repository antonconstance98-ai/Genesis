"""Base crawler interface for Genesis research crawlers."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime


@dataclass
class RawItem:
    """A single item crawled from an external source.

    Attributes
    ----------
    source_url:
        Canonical URL for deduplication and linking back to the original.
    source_type:
        One of: reddit, rss, scholar, news, youtube.
    title:
        Human-readable title of the item.
    content:
        Main text content (article body, post selftext, abstract, etc.).
    metadata:
        Source-specific metadata (score, author, citation_count, etc.).
    crawled_at:
        UTC timestamp of when this item was crawled.
    """

    source_url: str
    source_type: str  # reddit, rss, scholar, news, youtube
    title: str
    content: str
    metadata: dict = field(default_factory=dict)
    crawled_at: datetime = field(default_factory=datetime.utcnow)


class BaseCrawler(ABC):
    """Abstract base class that all Genesis crawlers must implement."""

    @abstractmethod
    async def crawl(self, **kwargs) -> list[RawItem]:
        """Crawl source and return raw items.

        Each crawler implementation defines its own keyword arguments
        (subreddits, feed_urls, queries, etc.).
        """
        ...
