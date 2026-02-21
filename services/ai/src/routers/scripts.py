"""Script generation endpoints.

POST /api/v1/scripts/generate          — full script (JSON)
POST /api/v1/scripts/generate/stream   — streaming SSE
POST /api/v1/scripts/hooks             — hook options
POST /api/v1/scripts/regenerate-section — regenerate one section
POST /api/v1/scripts/caption           — platform caption
"""

import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from ..agents.scriptwriter import ScriptwriterAgent
from ..claude.client import get_client
from .schemas import (
    CaptionRequest,
    CaptionResponse,
    HooksRequest,
    HooksResponse,
    RegenerateSectionRequest,
    RegenerateSectionResponse,
    ScriptGenerateRequest,
    ScriptGenerateResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/scripts", tags=["scripts"])


def _get_agent() -> ScriptwriterAgent:
    """Instantiate a ScriptwriterAgent with the shared Anthropic client."""
    return ScriptwriterAgent(client=get_client())


def _request_to_context(req: ScriptGenerateRequest) -> dict[str, Any]:
    """Convert a ScriptGenerateRequest into the context dict agents expect."""
    ctx: dict[str, Any] = {
        "topic": req.topic,
        "pillar": req.pillar,
        "mission": req.mission,
        "creator_vision": req.creator_vision.model_dump(),
        "content_format": req.content_format,
    }
    if req.research_context:
        ctx["research_context"] = req.research_context.model_dump()
    if req.reservoir_items:
        ctx["reservoir_items"] = [item.model_dump() for item in req.reservoir_items]
    return ctx


# ---------------------------------------------------------------------------
# POST /api/v1/scripts/generate
# ---------------------------------------------------------------------------
@router.post("/generate", response_model=ScriptGenerateResponse)
async def generate_script(req: ScriptGenerateRequest) -> ScriptGenerateResponse:
    """Generate a full CREATE 6-Part Framework script."""
    agent = _get_agent()
    context = _request_to_context(req)

    try:
        result = await agent.generate_full_script(context)
        return ScriptGenerateResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse script response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Script generation failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/scripts/generate/stream
# ---------------------------------------------------------------------------
@router.post("/generate/stream")
async def generate_script_stream(req: ScriptGenerateRequest) -> StreamingResponse:
    """Stream a full script generation via Server-Sent Events."""
    agent = _get_agent()
    context = _request_to_context(req)

    async def event_generator():
        try:
            async for chunk in agent.generate_full_script_stream(context):
                # SSE format: each event is "data: <payload>\n\n"
                yield f"data: {json.dumps({'text': chunk})}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as exc:
            logger.exception("Streaming script generation failed")
            yield f"data: {json.dumps({'error': str(exc)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


# ---------------------------------------------------------------------------
# POST /api/v1/scripts/hooks
# ---------------------------------------------------------------------------
@router.post("/hooks", response_model=HooksResponse)
async def generate_hooks(req: HooksRequest) -> HooksResponse:
    """Generate 3-5 hook options for a topic."""
    agent = _get_agent()
    context: dict[str, Any] = {
        "topic": req.topic,
        "pillar": req.pillar,
        "mission": req.mission,
        "creator_vision": req.creator_vision.model_dump(),
        "hook_type": req.hook_type,
        "content_format": req.content_format,
    }

    try:
        result = await agent.generate_hooks(context)
        return HooksResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse hooks response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Hook generation failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/scripts/regenerate-section
# ---------------------------------------------------------------------------
@router.post("/regenerate-section", response_model=RegenerateSectionResponse)
async def regenerate_section(req: RegenerateSectionRequest) -> RegenerateSectionResponse:
    """Regenerate a specific section of a script."""
    valid_sections = {"hook", "problem", "promise", "credibility", "delivery_points", "cta"}
    if req.section not in valid_sections:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid section '{req.section}'. Must be one of: {sorted(valid_sections)}",
        )

    agent = _get_agent()
    context: dict[str, Any] = {
        "topic": req.topic,
        "pillar": req.pillar,
        "mission": req.mission,
        "creator_vision": req.creator_vision.model_dump(),
        "existing_script": req.existing_script,
        "feedback": req.feedback,
    }

    try:
        result = await agent.regenerate_section(req.section, context)
        return RegenerateSectionResponse(
            section=req.section,
            content=result.get(req.section, result),
        )
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse regeneration response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Section regeneration failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# POST /api/v1/scripts/caption
# ---------------------------------------------------------------------------
@router.post("/caption", response_model=CaptionResponse)
async def generate_caption(req: CaptionRequest) -> CaptionResponse:
    """Generate a platform-optimised caption for content."""
    valid_platforms = {"instagram", "tiktok", "youtube"}
    if req.platform.lower() not in valid_platforms:
        raise HTTPException(
            status_code=422,
            detail=f"Invalid platform '{req.platform}'. Must be one of: {sorted(valid_platforms)}",
        )

    agent = _get_agent()
    context: dict[str, Any] = {
        "mission": req.mission,
        "creator_vision": req.creator_vision.model_dump(),
    }

    try:
        result = await agent.write_caption(
            script=req.script_content,
            platform=req.platform.lower(),
            context=context,
        )
        return CaptionResponse(**result)
    except json.JSONDecodeError as exc:
        logger.error("Failed to parse caption response: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="AI returned malformed response. Please retry.",
        ) from exc
    except Exception as exc:
        logger.exception("Caption generation failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
