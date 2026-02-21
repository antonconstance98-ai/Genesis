"""Research crawlers for Genesis.

Each crawler implements ``BaseCrawler`` and returns a list of ``RawItem``
objects from a specific source.
"""

from .base import BaseCrawler, RawItem
from .news import NewsCrawler
from .reddit import RedditCrawler
from .rss import RssCrawler
from .scholar import ScholarCrawler
from .youtube_trending import YouTubeTrendingCrawler

__all__ = [
    "BaseCrawler",
    "RawItem",
    "NewsCrawler",
    "RedditCrawler",
    "RssCrawler",
    "ScholarCrawler",
    "YouTubeTrendingCrawler",
]
