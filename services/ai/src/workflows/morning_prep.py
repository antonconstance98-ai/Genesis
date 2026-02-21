"""Morning preparation workflow — Temporal workflow.

Generates the Morning Dashboard content:
1. Generate topic suggestions using the Strategist agent.
2. Cache the dashboard data in Redis for instant frontend loading.

This is the "hero feature" — answers the creator's #1 pain point:
"What should I create today?"

Usage
-----
Schedule via Temporal (e.g. daily at 06:00 local) or trigger manually::

    from temporalio.client import Client
    client = await Client.connect("localhost:7233")
    await client.start_workflow(
        MorningPrepWorkflow.run,
        {
            "user_id": "user-123",
            "creator_vision": {...},
            "content_pillars": ["tech", "productivity"],
        },
        id="morning-prep-user-123-2026-02-21",
        task_queue="genesis-task-queue",
    )
"""

import json
import logging
from datetime import timedelta
from typing import Any

from temporalio import activity, workflow
from temporalio.common import RetryPolicy

logger = logging.getLogger(__name__)

_DEFAULT_RETRY = RetryPolicy(
    initial_interval=timedelta(seconds=3),
    backoff_coefficient=2.0,
    maximum_interval=timedelta(minutes=1),
    maximum_attempts=3,
)


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------


@activity.defn
async def generate_topic_suggestions(
    params: dict[str, Any],
) -> dict[str, Any]:
    """Use the Strategist agent to generate topic suggestions.

    Parameters (inside *params*)
    ----------------------------
    creator_vision : dict
        The creator's vision document.
    content_pillars : list[str]
        The creator's content pillars.
    recent_content : list[dict]
        Recently published content for gap analysis.
    analytics_data : dict | None
        Latest analytics snapshot.
    current_trends : list[str] | None
        Trending topics from the most recent crawl.
    """
    from ..agents.strategist import StrategistAgent
    from ..claude.client import get_client

    activity.logger.info("Generating topic suggestions ...")

    client = get_client()
    strategist = StrategistAgent(client=client)

    context = {
        "creator_vision": params.get("creator_vision", {}),
        "content_pillars": params.get("content_pillars", []),
        "recent_content": params.get("recent_content", []),
        "analytics_data": params.get("analytics_data"),
        "current_trends": params.get("current_trends"),
    }

    result = await strategist.suggest_topics(context)

    activity.logger.info(
        "Generated %d topic suggestions",
        len(result.get("suggestions", [])),
    )
    return result


@activity.defn
async def cache_dashboard(params: dict[str, Any]) -> dict[str, Any]:
    """Store the assembled dashboard data in Redis for instant loading.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
        The user's unique identifier.
    data : dict
        The complete dashboard payload to cache.
    ttl_seconds : int
        Cache TTL in seconds (default 86400 = 24 hours).
    """
    import redis.asyncio as aioredis

    from ..config import get_settings

    user_id: str = params.get("user_id", "")
    data: dict[str, Any] = params.get("data", {})
    ttl: int = params.get("ttl_seconds", 86400)

    if not user_id:
        activity.logger.error("cache_dashboard called without user_id")
        return {"cached": False, "error": "missing user_id"}

    activity.logger.info("Caching morning dashboard for user %s ...", user_id)

    settings = get_settings()
    r = aioredis.from_url(settings.redis_url, decode_responses=True)

    try:
        cache_key = f"genesis:dashboard:morning:{user_id}"
        await r.set(cache_key, json.dumps(data), ex=ttl)
        activity.logger.info("Dashboard cached at key %s (TTL=%ds)", cache_key, ttl)
        return {"cached": True, "key": cache_key}
    except Exception:
        activity.logger.exception("Failed to cache dashboard for user %s", user_id)
        return {"cached": False, "error": "redis_error"}
    finally:
        await r.aclose()


# ---------------------------------------------------------------------------
# Workflow
# ---------------------------------------------------------------------------


@workflow.defn
class MorningPrepWorkflow:
    """Morning preparation workflow.

    Generates topic suggestions via the Strategist agent, then caches
    the result in Redis so the Morning Dashboard loads instantly.
    """

    @workflow.run
    async def run(self, params: dict[str, Any]) -> dict[str, Any]:
        """Execute the morning prep pipeline.

        Parameters
        ----------
        params:
            Must include ``user_id``, ``creator_vision``, ``content_pillars``.
            Optional: ``recent_content``, ``analytics_data``, ``current_trends``.
        """
        user_id = params.get("user_id", "")
        workflow.logger.info("Starting MorningPrepWorkflow for user %s", user_id)

        # Step 1 — Generate topic suggestions
        suggestions = await workflow.execute_activity(
            generate_topic_suggestions,
            {
                "creator_vision": params.get("creator_vision", {}),
                "content_pillars": params.get("content_pillars", []),
                "recent_content": params.get("recent_content", []),
                "analytics_data": params.get("analytics_data"),
                "current_trends": params.get("current_trends"),
            },
            start_to_close_timeout=timedelta(minutes=5),
            retry_policy=_DEFAULT_RETRY,
        )

        # Step 2 — Assemble dashboard payload
        dashboard_data = {
            "user_id": user_id,
            "suggestions": suggestions.get("suggestions", []),
            "generated_by": "MorningPrepWorkflow",
        }

        # Step 3 — Cache in Redis
        cache_result = await workflow.execute_activity(
            cache_dashboard,
            {
                "user_id": user_id,
                "data": dashboard_data,
                "ttl_seconds": 86400,  # 24 hours
            },
            start_to_close_timeout=timedelta(minutes=1),
            retry_policy=_DEFAULT_RETRY,
        )

        result = {
            "user_id": user_id,
            "suggestions_count": len(suggestions.get("suggestions", [])),
            "cached": cache_result.get("cached", False),
        }
        workflow.logger.info("MorningPrepWorkflow complete: %s", result)
        return result
