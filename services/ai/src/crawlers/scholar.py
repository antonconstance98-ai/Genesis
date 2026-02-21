"""Semantic Scholar crawler.

Uses the Semantic Scholar Academic Graph API to search for papers
by keyword and return structured metadata.

API docs: https://api.semanticscholar.org/api-docs/graph
"""

import logging

import httpx

from .base import BaseCrawler, RawItem

logger = logging.getLogger(__name__)

_BASE_URL = "https://api.semanticscholar.org/graph/v1/paper/search"


class ScholarCrawler(BaseCrawler):
    """Search Semantic Scholar for academic papers matching queries."""

    async def crawl(
        self,
        *,
        queries: list[str],
        limit: int = 20,
    ) -> list[RawItem]:
        """Search Semantic Scholar for papers.

        Parameters
        ----------
        queries:
            List of search query strings (e.g. ``["creator economy burnout"]``).
        limit:
            Maximum number of results per query.

        Returns
        -------
        Deduplicated list of ``RawItem`` objects with paper metadata.
        """
        seen_ids: set[str] = set()
        items: list[RawItem] = []

        async with httpx.AsyncClient(timeout=30.0) as client:
            for query in queries:
                try:
                    response = await client.get(
                        _BASE_URL,
                        params={
                            "query": query,
                            "limit": limit,
                            "fields": "title,abstract,url,citationCount,year,venue,authors",
                        },
                    )

                    if response.status_code == 429:
                        logger.warning(
                            "Semantic Scholar rate limit hit for query: %s", query
                        )
                        continue

                    response.raise_for_status()
                    data = response.json()

                    for paper in data.get("data", []):
                        paper_id = paper.get("paperId", "")
                        if not paper_id or paper_id in seen_ids:
                            continue

                        seen_ids.add(paper_id)

                        # Build author list
                        authors = [
                            a.get("name", "")
                            for a in paper.get("authors", [])
                            if a.get("name")
                        ]

                        paper_url = paper.get(
                            "url",
                            f"https://www.semanticscholar.org/paper/{paper_id}",
                        )

                        items.append(
                            RawItem(
                                source_url=paper_url,
                                source_type="scholar",
                                title=paper.get("title", ""),
                                content=paper.get("abstract", "") or "",
                                metadata={
                                    "citation_count": paper.get("citationCount", 0),
                                    "year": paper.get("year"),
                                    "venue": paper.get("venue", ""),
                                    "authors": authors,
                                },
                            )
                        )

                except httpx.HTTPStatusError:
                    logger.exception(
                        "Semantic Scholar HTTP error for query: %s", query
                    )
                except Exception:
                    logger.exception(
                        "Error searching Semantic Scholar for: %s", query
                    )

        logger.info(
            "Scholar crawl complete: %d papers from %d queries",
            len(items),
            len(queries),
        )
        return items
