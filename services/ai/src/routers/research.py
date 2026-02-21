"""Research analysis endpoints.

POST /api/v1/research/analyze       — analyse a single research item
POST /api/v1/research/batch-analyze — batch analyse multiple items
POST /api/v1/research/search        — semantic search over indexed research
"""

import asyncio
import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..agents.researcher import ResearcherAgent
from ..claude.client import get_client
from ..vector.qdrant_client import get_qdrant
from .schemas import (
    BatchResearchRequest,
    BatchResearchResponse,
    ResearchAnalyzeRequest,
    ResearchAnalyzeResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/research", tags=["research"])


def _get_agent() -> ResearcherAgent:
    """Instantiate a ResearcherAgent with the shared Anthropic client."""
    return ResearcherAgent(client=get_client())


# ---------------------------------------------------------------------------
# POST /api/v1/research/analyze
# ---------------------------------------------------------------------------
@router.post("/analyze", response_model=ResearchAnalyzeResponse)
async def analyze_research(req: ResearchAnalyzeRequest) -> ResearchAnalyzeResponse:
    """Analyse a single research item against the creator's vision and pillars."""
    agent = _get_agent()

    try:
        result = await agent.analyze_item(
            raw_content=req.raw_content,
            creator_vision=req.creator_vision.model_dump(),
        )
        return ResearchAnalyzeResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse research analysis response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Research analysis failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/research/batch-analyze
# ---------------------------------------------------------------------------
@router.post("/batch-analyze", response_model=BatchResearchResponse)
async def batch_analyze_research(req: BatchResearchRequest) -> BatchResearchResponse:
    """Analyse multiple research items concurrently.

    Each item in ``req.items`` must have at least a ``content`` key.
    All items are analysed against the same creator vision.
    """
    if not req.items:
        raise HTTPException(status_code=422, detail="No items provided for analysis.")

    if len(req.items) > 20:
        raise HTTPException(
            status_code=422,
            detail="Batch size limited to 20 items. Please split into smaller batches.",
        )

    agent = _get_agent()
    creator_vision = req.creator_vision.model_dump()

    async def _analyze_one(item: dict[str, Any]) -> ResearchAnalyzeResponse:
        raw_content = item.get("content", item.get("text", ""))
        result = await agent.analyze_item(
            raw_content=raw_content,
            creator_vision=creator_vision,
        )
        return ResearchAnalyzeResponse(**result)

    try:
        results = await asyncio.gather(
            *[_analyze_one(item) for item in req.items],
            return_exceptions=True,
        )

        # Separate successes from failures
        successful: list[ResearchAnalyzeResponse] = []
        for i, result in enumerate(results):
            if isinstance(result, Exception):
                logger.error("Batch item %d failed: %s", i, result)
                # Return a placeholder for failed items
                successful.append(
                    ResearchAnalyzeResponse(
                        title=f"[Analysis failed for item {i}]",
                        summary=f"Error: {result!s}",
                        pillar_alignment={},
                        content_potential_score=1,
                        content_angles=[],
                        key_data_points=[],
                        saturation_flag=False,
                    )
                )
            else:
                successful.append(result)

        return BatchResearchResponse(results=successful)

    except Exception as exc:
        logger.exception("Batch research analysis failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/research/search
# ---------------------------------------------------------------------------


class ResearchSearchRequest(BaseModel):
    """Request body for POST /api/v1/research/search."""

    query: str = Field(..., min_length=1, description="Natural-language search query.")
    filters: dict[str, Any] | None = Field(
        default=None,
        description="Optional exact-match filters on payload fields (e.g. source_type, category).",
    )
    limit: int = Field(default=20, ge=1, le=100, description="Max results to return.")


class ResearchSearchResult(BaseModel):
    """A single search result."""

    id: str
    score: float
    title: str = ""
    text: str = ""
    source_url: str = ""
    source_type: str = ""
    category: str = ""
    tags: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class ResearchSearchResponse(BaseModel):
    """Response body for POST /api/v1/research/search."""

    results: list[ResearchSearchResult]
    total: int = 0


@router.post("/search", response_model=ResearchSearchResponse)
async def search_research(req: ResearchSearchRequest) -> ResearchSearchResponse:
    """Semantic search over indexed research items via Qdrant.

    Performs a vector similarity search using the query text, with optional
    exact-match filters on payload fields (e.g. ``source_type``, ``category``).
    """
    try:
        qdrant = get_qdrant()
        raw_results = qdrant.search_research(
            query=req.query,
            filters=req.filters,
            limit=req.limit,
        )

        results = []
        for r in raw_results:
            # Separate known fields from extra metadata
            known_keys = {"id", "score", "title", "text", "source_url", "source_type", "category", "tags"}
            extra_meta = {k: v for k, v in r.items() if k not in known_keys}

            results.append(
                ResearchSearchResult(
                    id=str(r.get("id", "")),
                    score=r.get("score", 0.0),
                    title=r.get("title", ""),
                    text=r.get("text", ""),
                    source_url=r.get("source_url", ""),
                    source_type=r.get("source_type", ""),
                    category=r.get("category", ""),
                    tags=r.get("tags", []),
                    metadata=extra_meta,
                )
            )

        return ResearchSearchResponse(results=results, total=len(results))

    except Exception as exc:
        logger.exception("Research search failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
