"""Weekly Brief — Temporal workflow.

Generates a natural-language weekly performance brief every Monday
at 6 AM. Aggregates analytics data from the past week and uses the
Analyst agent (Sonnet model) to produce actionable recommendations.

Creators need decisions, not charts — this is the primary analytics
delivery mechanism.

Usage
-----
Schedule via Temporal (Monday 6 AM cron) or trigger manually::

    from temporalio.client import Client
    client = await Client.connect("localhost:7233")
    await client.start_workflow(
        WeeklyBriefWorkflow.run,
        {
            "user_id": "...",
            "creator_vision_json": {...},
        },
        id="weekly-brief-<user_id>-<week>",
        task_queue="genesis-task-queue",
        cron_schedule="0 6 * * MON",
    )
"""

import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from temporalio import activity, workflow
from temporalio.common import RetryPolicy

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Retry policy
# ---------------------------------------------------------------------------
_DEFAULT_RETRY = RetryPolicy(
    initial_interval=timedelta(seconds=10),
    backoff_coefficient=2.0,
    maximum_interval=timedelta(minutes=5),
    maximum_attempts=3,
)


# ---------------------------------------------------------------------------
# Activities
# ---------------------------------------------------------------------------


@activity.defn
async def gather_weekly_data(params: dict[str, Any]) -> dict[str, Any]:
    """Aggregate analytics data from the past 7 days.

    Pulls from analytics_snapshots and computes summary statistics
    per platform and overall.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    """
    import asyncpg

    from ..config import get_settings

    user_id: str = params["user_id"]
    settings = get_settings()

    if not settings.database_url:
        activity.logger.warning("No database URL configured, returning empty data.")
        return {"user_id": user_id, "platforms": {}, "summary": {}}

    conn = await asyncpg.connect(settings.database_url)

    try:
        now = datetime.now(timezone.utc)
        week_ago = (now - timedelta(days=7)).strftime("%Y-%m-%d")
        today = now.strftime("%Y-%m-%d")

        # Fetch all snapshots from the past week
        rows = await conn.fetch(
            """
            SELECT platform, views, likes, comments, shares, saves,
                   performance_score, snapshot_date
            FROM analytics_snapshots
            WHERE user_id = $1
              AND snapshot_date >= $2
              AND snapshot_date <= $3
            ORDER BY snapshot_date DESC
            """,
            user_id,
            week_ago,
            today,
        )

        # Aggregate by platform
        platforms: dict[str, dict[str, Any]] = {}
        for row in rows:
            platform = row["platform"] or "unknown"
            if platform not in platforms:
                platforms[platform] = {
                    "total_views": 0,
                    "total_likes": 0,
                    "total_comments": 0,
                    "total_shares": 0,
                    "total_saves": 0,
                    "avg_performance_score": 0.0,
                    "snapshot_count": 0,
                    "score_sum": 0.0,
                }

            p = platforms[platform]
            p["total_views"] += row["views"] or 0
            p["total_likes"] += row["likes"] or 0
            p["total_comments"] += row["comments"] or 0
            p["total_shares"] += row["shares"] or 0
            p["total_saves"] += row["saves"] or 0
            p["snapshot_count"] += 1
            if row["performance_score"]:
                p["score_sum"] += float(row["performance_score"])

        # Compute averages
        for platform_data in platforms.values():
            count = platform_data["snapshot_count"]
            if count > 0:
                platform_data["avg_performance_score"] = round(
                    platform_data["score_sum"] / count, 4
                )
            del platform_data["score_sum"]

        # Overall summary
        total_views = sum(p["total_views"] for p in platforms.values())
        total_likes = sum(p["total_likes"] for p in platforms.values())
        total_comments = sum(p["total_comments"] for p in platforms.values())
        total_snapshots = sum(p["snapshot_count"] for p in platforms.values())
        avg_score = (
            sum(p["avg_performance_score"] * p["snapshot_count"] for p in platforms.values())
            / max(total_snapshots, 1)
        )

        # Fetch previous week for comparison
        two_weeks_ago = (now - timedelta(days=14)).strftime("%Y-%m-%d")
        prev_row = await conn.fetchrow(
            """
            SELECT
                SUM(views) as total_views,
                AVG(performance_score) as avg_score
            FROM analytics_snapshots
            WHERE user_id = $1
              AND snapshot_date >= $2
              AND snapshot_date < $3
            """,
            user_id,
            two_weeks_ago,
            week_ago,
        )

        prev_views = int(prev_row["total_views"]) if prev_row and prev_row["total_views"] else 0
        prev_score = float(prev_row["avg_score"]) if prev_row and prev_row["avg_score"] else 0.0

        # Calculate week-over-week changes
        views_change = (
            ((total_views - prev_views) / max(prev_views, 1)) * 100
            if prev_views > 0
            else 0
        )
        score_change = round(avg_score - prev_score, 4)

        summary = {
            "total_views": total_views,
            "total_likes": total_likes,
            "total_comments": total_comments,
            "total_content_pieces": total_snapshots,
            "avg_performance_score": round(avg_score, 4),
            "views_change_pct": round(views_change, 1),
            "score_change": score_change,
            "week_start": week_ago,
            "week_end": today,
        }

        return {
            "user_id": user_id,
            "platforms": platforms,
            "summary": summary,
        }

    finally:
        await conn.close()


@activity.defn
async def generate_brief(params: dict[str, Any]) -> dict[str, Any]:
    """Generate a natural language weekly brief using the Sonnet model.

    Produces actionable insights rather than just data summaries.
    Creators need decisions, not charts.

    Parameters (inside *params*)
    ----------------------------
    data : dict
        The aggregated weekly data from ``gather_weekly_data``.
    creator_vision_json : dict
        The creator's vision document for context.
    """
    import anthropic

    from ..config import get_settings

    data: dict[str, Any] = params["data"]
    creator_vision: dict[str, Any] = params.get("creator_vision_json", {})
    settings = get_settings()

    if not settings.anthropic_api_key:
        activity.logger.warning("No Anthropic API key configured. Returning raw data as brief.")
        return {
            "content": json.dumps(data.get("summary", {}), indent=2),
            "metrics": data.get("summary", {}),
            "recommendations": [],
        }

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    summary = data.get("summary", {})
    platforms = data.get("platforms", {})

    # Build prompt with Creator Vision as context (prompt caching = 90% savings)
    system_prompt = (
        "You are Genesis, an AI content strategy analyst for solo creators. "
        "Your job is to write a concise, actionable weekly performance brief. "
        "Focus on DECISIONS the creator should make, not just numbers. "
        "Be direct, specific, and encouraging. Use the creator's voice and vision "
        "to frame recommendations.\n\n"
    )

    if creator_vision:
        system_prompt += f"Creator Vision:\n{json.dumps(creator_vision, indent=2)}\n\n"

    user_prompt = (
        f"Write a weekly performance brief based on this data:\n\n"
        f"## Overall Summary\n"
        f"- Total views: {summary.get('total_views', 0):,}\n"
        f"- Views change from last week: {summary.get('views_change_pct', 0):+.1f}%\n"
        f"- Average performance score: {summary.get('avg_performance_score', 0):.2f}\n"
        f"- Score change from last week: {summary.get('score_change', 0):+.4f}\n"
        f"- Total content pieces tracked: {summary.get('total_content_pieces', 0)}\n\n"
        f"## Platform Breakdown\n{json.dumps(platforms, indent=2)}\n\n"
        f"Structure your response as:\n"
        f"1. **This Week's Headline** (1 sentence summary)\n"
        f"2. **Wins** (2-3 bullet points of what went well)\n"
        f"3. **Watch** (1-2 things to monitor)\n"
        f"4. **Action Items** (2-3 specific things to do this week)\n"
        f"5. **Content Ideas** (1-2 topic suggestions based on performance data)\n"
    )

    try:
        # Use Sonnet for brief generation (good balance of quality and cost)
        response = await client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1500,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}],
        )

        brief_content = response.content[0].text if response.content else ""

        # Extract recommendations (parse Action Items section)
        recommendations: list[str] = []
        in_action_items = False
        for line in brief_content.split("\n"):
            if "action item" in line.lower():
                in_action_items = True
                continue
            if in_action_items and line.strip().startswith(("-", "*", "1", "2", "3")):
                recommendations.append(line.strip().lstrip("-*0123456789. "))
            elif in_action_items and line.strip().startswith("**"):
                in_action_items = False

        return {
            "content": brief_content,
            "metrics": summary,
            "recommendations": recommendations,
        }

    except Exception:
        activity.logger.exception("Failed to generate weekly brief with AI")
        # Fallback: return raw data summary
        return {
            "content": f"Weekly summary: {summary.get('total_views', 0):,} views, "
            f"{summary.get('views_change_pct', 0):+.1f}% change. "
            f"Performance score: {summary.get('avg_performance_score', 0):.2f}.",
            "metrics": summary,
            "recommendations": [],
        }


@activity.defn
async def store_brief(params: dict[str, Any]) -> dict[str, Any]:
    """Save the generated brief to the weekly_briefs table.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    brief : dict
        Output from ``generate_brief``.
    week_start : str
        ISO date string for the start of the week.
    """
    import asyncpg

    from ..config import get_settings

    user_id: str = params["user_id"]
    brief: dict[str, Any] = params["brief"]
    week_start: str = params.get("week_start", "")
    settings = get_settings()

    if not settings.database_url:
        activity.logger.warning("No database URL configured. Brief not stored.")
        return {"stored": False, "reason": "no_database"}

    conn = await asyncpg.connect(settings.database_url)

    try:
        await conn.execute(
            """
            INSERT INTO weekly_briefs (user_id, content, metrics, recommendations, week_start)
            VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)
            """,
            user_id,
            brief.get("content", ""),
            json.dumps(brief.get("metrics", {})),
            json.dumps(brief.get("recommendations", [])),
            week_start,
        )

        activity.logger.info("Stored weekly brief for user=%s, week=%s", user_id, week_start)
        return {"stored": True}

    except Exception:
        activity.logger.exception("Failed to store weekly brief for user=%s", user_id)
        return {"stored": False, "reason": "database_error"}

    finally:
        await conn.close()


# ---------------------------------------------------------------------------
# Workflow
# ---------------------------------------------------------------------------


@workflow.defn
class WeeklyBriefWorkflow:
    """Weekly brief workflow — runs Monday 6 AM.

    Gathers a week's worth of analytics data, generates an AI-powered
    natural language brief with actionable recommendations, and stores
    it for the creator's Morning Dashboard.
    """

    @workflow.run
    async def run(self, config: dict[str, Any]) -> dict[str, Any]:
        """Execute the weekly brief pipeline.

        Parameters
        ----------
        config:
            Dict with keys:
            - user_id (str): The user to generate the brief for
            - creator_vision_json (dict): Creator Vision document
        """
        workflow.logger.info(
            "Starting WeeklyBriefWorkflow for user=%s",
            config.get("user_id"),
        )

        user_id = config["user_id"]

        # Step 1 — Gather weekly data
        weekly_data = await workflow.execute_activity(
            gather_weekly_data,
            {"user_id": user_id},
            start_to_close_timeout=timedelta(minutes=5),
            retry_policy=_DEFAULT_RETRY,
        )

        if not weekly_data.get("summary"):
            workflow.logger.info("No analytics data for the past week. Skipping brief generation.")
            return {"status": "skipped", "reason": "no_data"}

        # Step 2 — Generate the brief with AI
        brief = await workflow.execute_activity(
            generate_brief,
            {
                "data": weekly_data,
                "creator_vision_json": config.get("creator_vision_json", {}),
            },
            start_to_close_timeout=timedelta(minutes=5),
            retry_policy=_DEFAULT_RETRY,
        )

        # Step 3 — Store the brief
        week_start = weekly_data.get("summary", {}).get(
            "week_start",
            datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        )

        store_result = await workflow.execute_activity(
            store_brief,
            {
                "user_id": user_id,
                "brief": brief,
                "week_start": week_start,
            },
            start_to_close_timeout=timedelta(minutes=2),
            retry_policy=_DEFAULT_RETRY,
        )

        result = {
            "user_id": user_id,
            "brief_generated": True,
            "brief_stored": store_result.get("stored", False),
            "week_start": week_start,
        }

        workflow.logger.info("WeeklyBriefWorkflow complete: %s", result)
        return result
