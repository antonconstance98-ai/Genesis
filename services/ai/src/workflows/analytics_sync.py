"""Analytics Sync — Temporal workflow.

Orchestrates periodic analytics data collection from YouTube,
Instagram, and TikTok. Runs every 6 hours.

Each platform sync:
1. Fetches video/media stats from the platform API.
2. Normalises metrics to a common format.
3. Computes a performance score.
4. Stores analytics snapshots in PostgreSQL.

Also monitors the 20-video cycle (100-Video Rule Engine) and
triggers cycle analysis when a cycle boundary is reached.

Usage
-----
Schedule via Temporal (e.g. every 6 hours) or trigger manually::

    from temporalio.client import Client
    client = await Client.connect("localhost:7233")
    await client.start_workflow(
        AnalyticsSyncWorkflow.run,
        {
            "user_id": "...",
            "youtube_token": "...",
            "instagram_token": "...",
            "tiktok_token": "...",
        },
        id="analytics-sync-<user_id>-<timestamp>",
        task_queue="genesis-task-queue",
    )
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import Any

from temporalio import activity, workflow
from temporalio.common import RetryPolicy

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Retry policy shared across activities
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
async def sync_youtube(params: dict[str, Any]) -> dict[str, Any]:
    """Fetch all YouTube video stats and retention curves.

    Computes performance scores and stores analytics snapshots.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    access_token : str
    channel_id : str | None
        If not provided, defaults to the authenticated user's channel.
    """
    from ..platforms.performance import compute_performance_score, normalize_metrics
    from ..platforms.youtube import YouTubeClient

    user_id: str = params["user_id"]
    access_token: str = params["access_token"]
    channel_id: str | None = params.get("channel_id")

    if not access_token:
        activity.logger.warning("No YouTube access token for user=%s, skipping.", user_id)
        return {"platform": "youtube", "synced": 0, "errors": 0, "skipped": True}

    client = YouTubeClient(access_token)
    synced = 0
    errors = 0

    try:
        # If no channel_id, get the authenticated user's channel
        if not channel_id:
            import httpx

            async with httpx.AsyncClient(
                timeout=30.0,
                headers={"Authorization": f"Bearer {access_token}"},
            ) as http:
                resp = await http.get(
                    "https://www.googleapis.com/youtube/v3/channels",
                    params={"part": "id", "mine": "true"},
                )
                resp.raise_for_status()
                channels = resp.json().get("items", [])
                if channels:
                    channel_id = channels[0]["id"]
                else:
                    activity.logger.warning("No YouTube channel found for user=%s", user_id)
                    return {"platform": "youtube", "synced": 0, "errors": 0, "skipped": True}

        # Fetch all videos
        videos = await client.get_channel_videos(channel_id, max_results=50)
        activity.logger.info("Found %d YouTube videos for user=%s", len(videos), user_id)

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        for video in videos:
            try:
                video_id = video["videoId"]

                # Fetch retention curve
                retention = await client.get_retention_curve(video_id)
                video["retention"] = retention

                # Normalise and score
                normalised = normalize_metrics(video, "youtube")
                score = compute_performance_score(normalised)

                # Build snapshot record
                snapshot = {
                    "user_id": user_id,
                    "platform": "youtube",
                    "external_id": video_id,
                    "views": normalised["views"],
                    "likes": normalised["likes"],
                    "comments": normalised["comments"],
                    "shares": normalised["shares"],
                    "saves": normalised["saves"],
                    "retention": retention,
                    "performance_score": score,
                    "snapshot_date": today,
                }

                # Store in database via the AI service's DB connection
                await _store_snapshot(snapshot)
                synced += 1

            except Exception:
                activity.logger.exception(
                    "Failed to process YouTube video %s",
                    video.get("videoId", "?"),
                )
                errors += 1

            # Heartbeat
            activity.heartbeat(f"YouTube: {synced + errors}/{len(videos)}")

    finally:
        await client.close()

    activity.logger.info(
        "YouTube sync complete for user=%s: %d synced, %d errors",
        user_id, synced, errors,
    )
    return {"platform": "youtube", "synced": synced, "errors": errors}


@activity.defn
async def sync_instagram(params: dict[str, Any]) -> dict[str, Any]:
    """Fetch Instagram media insights, compute scores, store snapshots.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    access_token : str
    """
    from ..platforms.instagram import InstagramClient
    from ..platforms.performance import compute_performance_score, normalize_metrics

    user_id: str = params["user_id"]
    access_token: str = params["access_token"]

    if not access_token:
        activity.logger.warning("No Instagram access token for user=%s, skipping.", user_id)
        return {"platform": "instagram", "synced": 0, "errors": 0, "skipped": True}

    client = InstagramClient(access_token)
    synced = 0
    errors = 0

    try:
        media_list = await client.get_media_list(limit=50)
        activity.logger.info("Found %d Instagram media for user=%s", len(media_list), user_id)

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        for media in media_list:
            try:
                media_id = media["id"]
                media_type = media.get("media_type", "").upper()

                # Fetch insights based on media type
                if media_type == "VIDEO" or media_type == "REEL":
                    insights = await client.get_reel_insights(media_id)
                else:
                    insights = await client.get_media_insights(media_id)

                if "error" in insights:
                    errors += 1
                    continue

                # Normalise and score
                normalised = normalize_metrics(insights, "instagram")
                score = compute_performance_score(normalised)

                snapshot = {
                    "user_id": user_id,
                    "platform": "instagram",
                    "external_id": media_id,
                    "views": normalised["views"],
                    "likes": normalised["likes"],
                    "comments": normalised["comments"],
                    "shares": normalised["shares"],
                    "saves": normalised["saves"],
                    "retention": None,  # Not available via Instagram API
                    "performance_score": score,
                    "snapshot_date": today,
                }

                await _store_snapshot(snapshot)
                synced += 1

            except Exception:
                activity.logger.exception(
                    "Failed to process Instagram media %s",
                    media.get("id", "?"),
                )
                errors += 1

            activity.heartbeat(f"Instagram: {synced + errors}/{len(media_list)}")

    finally:
        await client.close()

    activity.logger.info(
        "Instagram sync complete for user=%s: %d synced, %d errors",
        user_id, synced, errors,
    )
    return {"platform": "instagram", "synced": synced, "errors": errors}


@activity.defn
async def sync_tiktok(params: dict[str, Any]) -> dict[str, Any]:
    """Fetch TikTok video insights, compute scores, store snapshots.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    access_token : str
    """
    from ..platforms.performance import compute_performance_score, normalize_metrics
    from ..platforms.tiktok import TikTokClient

    user_id: str = params["user_id"]
    access_token: str = params["access_token"]

    if not access_token:
        activity.logger.warning("No TikTok access token for user=%s, skipping.", user_id)
        return {"platform": "tiktok", "synced": 0, "errors": 0, "skipped": True}

    client = TikTokClient(access_token)
    synced = 0
    errors = 0

    try:
        # Fetch user videos (paginate through all available)
        all_videos: list[dict[str, Any]] = []
        cursor = 0
        has_more = True

        while has_more and len(all_videos) < 100:  # Cap at 100 videos
            result = await client.get_user_videos(cursor=cursor, max_count=20)
            if "error" in result:
                activity.logger.warning("TikTok API error: %s", result["error"])
                break

            all_videos.extend(result["videos"])
            cursor = result["cursor"]
            has_more = result["has_more"]

        activity.logger.info("Found %d TikTok videos for user=%s", len(all_videos), user_id)

        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        for video in all_videos:
            try:
                video_id = video["videoId"]

                # Normalise and score (video already has basic stats)
                normalised = normalize_metrics(video, "tiktok")
                score = compute_performance_score(normalised)

                snapshot = {
                    "user_id": user_id,
                    "platform": "tiktok",
                    "external_id": video_id,
                    "views": normalised["views"],
                    "likes": normalised["likes"],
                    "comments": normalised["comments"],
                    "shares": normalised["shares"],
                    "saves": normalised["saves"],
                    "retention": None,  # Not available via TikTok API
                    "performance_score": score,
                    "snapshot_date": today,
                }

                await _store_snapshot(snapshot)
                synced += 1

            except Exception:
                activity.logger.exception(
                    "Failed to process TikTok video %s",
                    video.get("videoId", "?"),
                )
                errors += 1

            activity.heartbeat(f"TikTok: {synced + errors}/{len(all_videos)}")

    finally:
        await client.close()

    activity.logger.info(
        "TikTok sync complete for user=%s: %d synced, %d errors",
        user_id, synced, errors,
    )
    return {"platform": "tiktok", "synced": synced, "errors": errors}


@activity.defn
async def check_video_cycle(params: dict[str, Any]) -> dict[str, Any]:
    """Check if the user has reached a 20-video cycle boundary.

    The 100-Video Rule Engine tracks videos in 20-video cycles.
    When a new cycle is complete, triggers a Bayesian analysis of
    the cycle's performance patterns.

    Parameters (inside *params*)
    ----------------------------
    user_id : str
    """
    import asyncpg

    from ..config import get_settings

    user_id: str = params["user_id"]
    settings = get_settings()

    if not settings.database_url:
        activity.logger.warning("No database URL configured, skipping cycle check.")
        return {"cycle_complete": False, "reason": "no_database"}

    try:
        conn = await asyncpg.connect(settings.database_url)

        try:
            # Count total unique content pieces with analytics snapshots
            total_videos = await conn.fetchval(
                """
                SELECT COUNT(DISTINCT content_piece_id)
                FROM analytics_snapshots
                WHERE user_id = $1 AND content_piece_id IS NOT NULL
                """,
                user_id,
            )

            # Get the latest completed cycle number
            latest_cycle = await conn.fetchval(
                """
                SELECT COALESCE(MAX(cycle_number), 0)
                FROM video_cycles
                WHERE user_id = $1
                """,
                user_id,
            )

            # Calculate expected video count for the next cycle
            expected_for_next_cycle = (latest_cycle + 1) * 20

            if total_videos and total_videos >= expected_for_next_cycle:
                new_cycle_number = latest_cycle + 1
                activity.logger.info(
                    "User %s has reached cycle %d (%d videos). Triggering analysis.",
                    user_id,
                    new_cycle_number,
                    total_videos,
                )

                # Create cycle record (analysis will be filled by the analyst agent)
                await conn.execute(
                    """
                    INSERT INTO video_cycles (user_id, cycle_number, video_count, created_at)
                    VALUES ($1, $2, $3, NOW())
                    """,
                    user_id,
                    new_cycle_number,
                    20,
                )

                return {
                    "cycle_complete": True,
                    "cycle_number": new_cycle_number,
                    "total_videos": total_videos,
                }

            return {
                "cycle_complete": False,
                "total_videos": total_videos or 0,
                "next_cycle_at": expected_for_next_cycle,
                "videos_remaining": expected_for_next_cycle - (total_videos or 0),
            }

        finally:
            await conn.close()

    except Exception:
        activity.logger.exception("Error checking video cycle for user=%s", user_id)
        return {"cycle_complete": False, "error": "database_error"}


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------


async def _store_snapshot(snapshot: dict[str, Any]) -> None:
    """Store an analytics snapshot in PostgreSQL.

    Uses asyncpg directly since this runs inside a Temporal activity
    context, not within the FastAPI request lifecycle.
    """
    import asyncpg

    from ..config import get_settings

    settings = get_settings()
    if not settings.database_url:
        logger.warning("No database URL configured. Snapshot not stored.")
        return

    conn = await asyncpg.connect(settings.database_url)
    try:
        import json

        retention_json = json.dumps(snapshot["retention"]) if snapshot.get("retention") else None

        await conn.execute(
            """
            INSERT INTO analytics_snapshots
                (user_id, platform, views, likes, comments, shares, saves,
                 retention, performance_score, snapshot_date)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
            """,
            snapshot["user_id"],
            snapshot["platform"],
            snapshot["views"],
            snapshot["likes"],
            snapshot["comments"],
            snapshot["shares"],
            snapshot["saves"],
            retention_json,
            snapshot["performance_score"],
            snapshot["snapshot_date"],
        )
    finally:
        await conn.close()


# ---------------------------------------------------------------------------
# Workflow
# ---------------------------------------------------------------------------


@workflow.defn
class AnalyticsSyncWorkflow:
    """Analytics sync workflow — runs every 6 hours.

    Fetches analytics from YouTube, Instagram, and TikTok in parallel,
    then checks for video cycle boundaries.
    """

    @workflow.run
    async def run(self, config: dict[str, Any]) -> dict[str, Any]:
        """Execute the analytics sync pipeline.

        Parameters
        ----------
        config:
            Dict with keys:
            - user_id (str): The user to sync for
            - youtube_token (str | None): YouTube OAuth access token
            - instagram_token (str | None): Instagram access token
            - tiktok_token (str | None): TikTok access token
            - channel_id (str | None): YouTube channel ID (optional)
        """
        workflow.logger.info("Starting AnalyticsSyncWorkflow for user=%s", config.get("user_id"))

        user_id = config["user_id"]

        # Run all platform syncs in parallel
        yt_handle = workflow.start_activity(
            sync_youtube,
            {
                "user_id": user_id,
                "access_token": config.get("youtube_token", ""),
                "channel_id": config.get("channel_id"),
            },
            start_to_close_timeout=timedelta(minutes=15),
            heartbeat_timeout=timedelta(minutes=3),
            retry_policy=_DEFAULT_RETRY,
        )

        ig_handle = workflow.start_activity(
            sync_instagram,
            {
                "user_id": user_id,
                "access_token": config.get("instagram_token", ""),
            },
            start_to_close_timeout=timedelta(minutes=15),
            heartbeat_timeout=timedelta(minutes=3),
            retry_policy=_DEFAULT_RETRY,
        )

        tt_handle = workflow.start_activity(
            sync_tiktok,
            {
                "user_id": user_id,
                "access_token": config.get("tiktok_token", ""),
            },
            start_to_close_timeout=timedelta(minutes=15),
            heartbeat_timeout=timedelta(minutes=3),
            retry_policy=_DEFAULT_RETRY,
        )

        # Await all results
        yt_result = await yt_handle
        ig_result = await ig_handle
        tt_result = await tt_handle

        # Check video cycle boundary
        cycle_result = await workflow.execute_activity(
            check_video_cycle,
            {"user_id": user_id},
            start_to_close_timeout=timedelta(minutes=2),
            retry_policy=_DEFAULT_RETRY,
        )

        result = {
            "user_id": user_id,
            "youtube": yt_result,
            "instagram": ig_result,
            "tiktok": tt_result,
            "cycle_check": cycle_result,
        }

        workflow.logger.info("AnalyticsSyncWorkflow complete: %s", result)
        return result
