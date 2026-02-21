"""Genesis Temporal Worker — long-running process that polls for workflow tasks.

Starts a Temporal worker listening on the ``genesis-task-queue`` task queue
and registers all known workflows and activities.

Usage
-----
    uv run python -m src.worker

Or from the project root:

    cd services/temporal-worker && uv run python -m src.worker
"""

import asyncio
import logging
import os
import sys
from datetime import timedelta
from typing import Any

from temporalio import activity, workflow
from temporalio.client import Client
from temporalio.worker import Worker

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Default config
# ---------------------------------------------------------------------------
TEMPORAL_ADDRESS = os.environ.get("TEMPORAL_ADDRESS", "localhost:7233")
TASK_QUEUE = "genesis-task-queue"


# ---------------------------------------------------------------------------
# Import real workflows and activities from the AI service
# ---------------------------------------------------------------------------
# Add the AI service src to the path so we can import from it
_ai_service_path = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "ai")
)
if _ai_service_path not in sys.path:
    sys.path.insert(0, _ai_service_path)

try:
    from src.workflows.daily_crawl import (
        DailyCrawlWorkflow,
        analyze_and_index,
        crawl_all_sources,
    )
    from src.workflows.morning_prep import (
        MorningPrepWorkflow,
        cache_dashboard,
        generate_topic_suggestions,
    )

    _REAL_WORKFLOWS_AVAILABLE = True
    logger.info("Real workflow modules loaded successfully.")
except ImportError:
    _REAL_WORKFLOWS_AVAILABLE = False
    logger.warning(
        "Could not import real workflow modules. "
        "Falling back to placeholder activities."
    )

# --- Analytics & Weekly Brief workflows ---
try:
    from src.workflows.analytics_sync import (
        AnalyticsSyncWorkflow,
        check_video_cycle,
        sync_instagram,
        sync_tiktok,
        sync_youtube,
    )
    from src.workflows.weekly_brief import (
        WeeklyBriefWorkflow,
        gather_weekly_data,
        generate_brief,
        store_brief,
    )

    _ANALYTICS_WORKFLOWS_AVAILABLE = True
    logger.info("Analytics workflow modules loaded successfully.")
except ImportError:
    _ANALYTICS_WORKFLOWS_AVAILABLE = False
    logger.warning(
        "Could not import analytics workflow modules. "
        "Analytics sync and weekly briefs will not be available."
    )


# ---------------------------------------------------------------------------
# Placeholder activities — used as fallback when real modules are unavailable
# ---------------------------------------------------------------------------
@activity.defn
async def run_research_crawl(params: dict[str, Any]) -> dict[str, Any]:
    """Placeholder: kick off a research crawl for a given topic."""
    activity.logger.info("run_research_crawl called with %s", params)
    return {"status": "completed", "items_found": 0}


@activity.defn
async def generate_content_brief(params: dict[str, Any]) -> dict[str, Any]:
    """Placeholder: generate a content brief via the AI service."""
    activity.logger.info("generate_content_brief called with %s", params)
    return {"status": "completed", "brief": ""}


@activity.defn
async def refresh_analytics_snapshot(params: dict[str, Any]) -> dict[str, Any]:
    """Placeholder: pull latest analytics for a creator's content."""
    activity.logger.info("refresh_analytics_snapshot called with %s", params)
    return {"status": "completed", "snapshots": 0}


# ---------------------------------------------------------------------------
# Placeholder workflows — used as fallback
# ---------------------------------------------------------------------------
@workflow.defn
class MorningBriefWorkflow:
    """Placeholder: daily workflow that assembles the Morning Dashboard brief."""

    @workflow.run
    async def run(self, creator_id: str) -> dict[str, Any]:
        # Step 1 — refresh analytics
        analytics = await workflow.execute_activity(
            refresh_analytics_snapshot,
            {"creator_id": creator_id},
            start_to_close_timeout=timedelta(minutes=5),
        )

        # Step 2 — crawl for fresh research
        research = await workflow.execute_activity(
            run_research_crawl,
            {"creator_id": creator_id, "mode": "trending"},
            start_to_close_timeout=timedelta(minutes=10),
        )

        # Step 3 — generate the brief
        brief = await workflow.execute_activity(
            generate_content_brief,
            {
                "creator_id": creator_id,
                "analytics": analytics,
                "research": research,
            },
            start_to_close_timeout=timedelta(minutes=5),
        )

        return {"analytics": analytics, "research": research, "brief": brief}


# ---------------------------------------------------------------------------
# Worker entry point
# ---------------------------------------------------------------------------
def _build_workflow_list() -> list:
    """Assemble the list of workflow classes to register."""
    workflows = [MorningBriefWorkflow]
    if _REAL_WORKFLOWS_AVAILABLE:
        workflows.extend([DailyCrawlWorkflow, MorningPrepWorkflow])
    if _ANALYTICS_WORKFLOWS_AVAILABLE:
        workflows.extend([AnalyticsSyncWorkflow, WeeklyBriefWorkflow])
    return workflows


def _build_activity_list() -> list:
    """Assemble the list of activity functions to register."""
    activities = [
        run_research_crawl,
        generate_content_brief,
        refresh_analytics_snapshot,
    ]
    if _REAL_WORKFLOWS_AVAILABLE:
        activities.extend([
            crawl_all_sources,
            analyze_and_index,
            generate_topic_suggestions,
            cache_dashboard,
        ])
    if _ANALYTICS_WORKFLOWS_AVAILABLE:
        activities.extend([
            sync_youtube,
            sync_instagram,
            sync_tiktok,
            check_video_cycle,
            gather_weekly_data,
            generate_brief,
            store_brief,
        ])
    return activities


async def main() -> None:
    """Connect to Temporal and start the worker."""
    logging.basicConfig(level=logging.INFO)

    logger.info("Connecting to Temporal at %s ...", TEMPORAL_ADDRESS)
    client = await Client.connect(TEMPORAL_ADDRESS)

    workflows = _build_workflow_list()
    activities = _build_activity_list()

    logger.info(
        "Starting worker on task queue '%s' with %d workflows and %d activities ...",
        TASK_QUEUE,
        len(workflows),
        len(activities),
    )

    worker = Worker(
        client,
        task_queue=TASK_QUEUE,
        workflows=workflows,
        activities=activities,
    )

    logger.info("Worker is running. Press Ctrl+C to stop.")
    await worker.run()


if __name__ == "__main__":
    asyncio.run(main())
