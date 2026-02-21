"""Brief generation and analytics endpoints.

POST /api/v1/briefs/weekly         — weekly performance brief
POST /api/v1/briefs/cycle-analysis — 20-video cycle pattern analysis
"""

import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException

from ..agents.analyst import AnalystAgent
from ..claude.client import get_client
from .schemas import (
    CycleAnalysisRequest,
    CycleAnalysisResponse,
    WeeklyBriefRequest,
    WeeklyBriefResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/briefs", tags=["briefs"])


def _get_agent() -> AnalystAgent:
    """Instantiate an AnalystAgent with the shared Anthropic client."""
    return AnalystAgent(client=get_client())


# ---------------------------------------------------------------------------
# POST /api/v1/briefs/weekly
# ---------------------------------------------------------------------------
@router.post("/weekly", response_model=WeeklyBriefResponse)
async def generate_weekly_brief(req: WeeklyBriefRequest) -> WeeklyBriefResponse:
    """Generate a natural-language weekly performance brief.

    Includes key metrics, top performer analysis, mission balance
    assessment, and 3-5 specific recommendations.
    """
    agent = _get_agent()

    data: dict[str, Any] = {
        "metrics": req.metrics,
        "content_history": req.content_history,
    }
    if req.previous_period is not None:
        data["previous_period"] = req.previous_period

    context: dict[str, Any] = {
        "creator_vision": req.creator_vision.model_dump(),
    }

    try:
        result = await agent.generate_weekly_brief(data, context)
        return WeeklyBriefResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse weekly brief response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Weekly brief generation failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/briefs/cycle-analysis
# ---------------------------------------------------------------------------
@router.post("/cycle-analysis", response_model=CycleAnalysisResponse)
async def generate_cycle_analysis(req: CycleAnalysisRequest) -> CycleAnalysisResponse:
    """Analyse a 20-video content cycle for performance patterns.

    Uses Opus for deep Bayesian pattern detection.  Only surfaces
    patterns with >70% posterior probability.
    """
    agent = _get_agent()

    context: dict[str, Any] = {
        "creator_vision": req.creator_vision.model_dump(),
    }

    try:
        result = await agent.detect_patterns(req.cycle_data, context)
        return CycleAnalysisResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse cycle analysis response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Cycle analysis failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
