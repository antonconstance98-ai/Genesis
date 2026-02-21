"""Topic suggestion endpoints.

POST /api/v1/suggestions/topics — generate topic suggestions
"""

import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException

from ..agents.strategist import StrategistAgent
from ..claude.client import get_client
from .schemas import (
    TopicSuggestionRequest,
    TopicSuggestionResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/suggestions", tags=["suggestions"])


def _get_agent() -> StrategistAgent:
    """Instantiate a StrategistAgent with the shared Anthropic client."""
    return StrategistAgent(client=get_client())


# ---------------------------------------------------------------------------
# POST /api/v1/suggestions/topics
# ---------------------------------------------------------------------------
@router.post("/topics", response_model=TopicSuggestionResponse)
async def suggest_topics(req: TopicSuggestionRequest) -> TopicSuggestionResponse:
    """Generate 5-7 AI-powered topic suggestions for the creator.

    Balances mission distribution (attract/nurture/position/convert),
    avoids recently covered topics, and mixes evergreen with trending.
    """
    agent = _get_agent()

    context: dict[str, Any] = {
        "creator_vision": req.creator_vision.model_dump(),
        "content_pillars": req.content_pillars,
        "recent_content": req.recent_content,
    }

    if req.analytics_data is not None:
        context["analytics_data"] = req.analytics_data

    if req.current_trends is not None:
        context["current_trends"] = req.current_trends

    try:
        result = await agent.suggest_topics(context)
        return TopicSuggestionResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse topic suggestions response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Topic suggestion failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
