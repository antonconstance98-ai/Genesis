"""Analytics endpoints.

POST /api/v1/analytics/sync/{platform}       — trigger manual sync
GET  /api/v1/analytics/retention/{video_id}   — get retention curve data
POST /api/v1/analytics/performance-score      — compute performance score
POST /api/v1/analytics/cycle-check            — check if video cycle is complete
POST /api/v1/analytics/manual-retention       — accept manual retention data
"""

import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..config import get_settings
from ..platforms.performance import compute_performance_score, compute_rates, normalize_metrics

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------


class SyncRequest(BaseModel):
    """Request to trigger a manual analytics sync."""
    user_id: str
    access_token: str
    channel_id: str | None = None  # YouTube only


class SyncResponse(BaseModel):
    """Response from a manual sync trigger."""
    status: str
    platform: str
    synced: int = 0
    errors: int = 0
    message: str = ""


class PerformanceScoreRequest(BaseModel):
    """Request to compute a performance score from raw metrics."""
    views: int = 0
    likes: int = 0
    comments: int = 0
    shares: int = 0
    saves: int = 0
    reach: int = 0
    avg_watch_time: float = 0
    duration: float = 0
    replays: int = 0
    completion_rate: float | None = None
    platform: str = "generic"


class PerformanceScoreResponse(BaseModel):
    """Computed performance score with rate breakdown."""
    score: float
    rates: dict[str, float]
    normalised_metrics: dict[str, Any]


class CycleCheckRequest(BaseModel):
    """Request to check video cycle status."""
    user_id: str


class CycleCheckResponse(BaseModel):
    """Video cycle check result."""
    cycle_complete: bool
    cycle_number: int | None = None
    total_videos: int = 0
    next_cycle_at: int | None = None
    videos_remaining: int | None = None


class ManualRetentionRequest(BaseModel):
    """Request to submit manual retention data (for IG/TikTok)."""
    user_id: str
    content_piece_id: str | None = None
    platform: str
    external_id: str
    retention_data: list[float] = Field(
        ...,
        description="Array of retention percentages (0.0-1.0) at each point in the video",
    )


class ManualRetentionResponse(BaseModel):
    """Response from manual retention submission."""
    status: str
    message: str


class RetentionResponse(BaseModel):
    """Retention curve data for a video."""
    video_id: str
    retention: list[float]
    point_count: int


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


@router.post(
    "/sync/{platform}",
    response_model=SyncResponse,
    summary="Trigger manual analytics sync for a platform",
)
async def trigger_sync(platform: str, request: SyncRequest) -> SyncResponse:
    """Trigger a manual analytics sync for a specific platform.

    This runs the sync inline (not via Temporal) for immediate results.
    For scheduled syncs, use the AnalyticsSyncWorkflow.
    """
    if platform not in ("youtube", "instagram", "tiktok"):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported platform: {platform}. Must be youtube, instagram, or tiktok.",
        )

    if not request.access_token:
        raise HTTPException(
            status_code=400,
            detail=f"Access token required for {platform} sync.",
        )

    try:
        if platform == "youtube":
            from ..platforms.youtube import YouTubeClient

            client = YouTubeClient(request.access_token)
            try:
                channel_id = request.channel_id
                if not channel_id:
                    # Try to get the authenticated user's channel
                    import httpx

                    async with httpx.AsyncClient(
                        timeout=30.0,
                        headers={"Authorization": f"Bearer {request.access_token}"},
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
                            return SyncResponse(
                                status="error",
                                platform=platform,
                                message="No YouTube channel found for this account.",
                            )

                videos = await client.get_channel_videos(channel_id, max_results=50)

                synced = 0
                for video in videos:
                    try:
                        retention = await client.get_retention_curve(video["videoId"])
                        video["retention"] = retention
                        normalised = normalize_metrics(video, "youtube")
                        score = compute_performance_score(normalised)
                        # In a manual sync we compute but don't store (no DB in this context)
                        synced += 1
                    except Exception:
                        logger.exception("Failed to process video %s", video.get("videoId"))

                return SyncResponse(
                    status="completed",
                    platform=platform,
                    synced=synced,
                    message=f"Processed {synced}/{len(videos)} YouTube videos.",
                )
            finally:
                await client.close()

        elif platform == "instagram":
            from ..platforms.instagram import InstagramClient

            client = InstagramClient(request.access_token)
            try:
                media_list = await client.get_media_list(limit=50)
                synced = 0
                for media in media_list:
                    try:
                        insights = await client.get_media_insights(media["id"])
                        if "error" not in insights:
                            normalised = normalize_metrics(insights, "instagram")
                            compute_performance_score(normalised)
                            synced += 1
                    except Exception:
                        logger.exception("Failed to process media %s", media.get("id"))

                return SyncResponse(
                    status="completed",
                    platform=platform,
                    synced=synced,
                    message=f"Processed {synced}/{len(media_list)} Instagram media items.",
                )
            finally:
                await client.close()

        else:  # tiktok
            from ..platforms.tiktok import TikTokClient

            client = TikTokClient(request.access_token)
            try:
                result = await client.get_user_videos(cursor=0, max_count=20)
                videos = result.get("videos", [])
                synced = 0
                for video in videos:
                    try:
                        normalised = normalize_metrics(video, "tiktok")
                        compute_performance_score(normalised)
                        synced += 1
                    except Exception:
                        logger.exception("Failed to process video %s", video.get("videoId"))

                return SyncResponse(
                    status="completed",
                    platform=platform,
                    synced=synced,
                    message=f"Processed {synced}/{len(videos)} TikTok videos.",
                )
            finally:
                await client.close()

    except Exception as exc:
        logger.exception("Analytics sync failed for platform=%s", platform)
        raise HTTPException(
            status_code=500,
            detail=f"Sync failed: {exc!s}",
        ) from exc


@router.get(
    "/retention/{video_id}",
    response_model=RetentionResponse,
    summary="Get retention curve data for a video",
)
async def get_retention(video_id: str) -> RetentionResponse:
    """Fetch the retention curve for a YouTube video.

    NOTE: Retention curves are only available for YouTube via API.
    For Instagram and TikTok, use the manual-retention endpoint.
    """
    settings = get_settings()

    # Check for stored retention data in the database first
    if settings.database_url:
        try:
            import asyncpg

            conn = await asyncpg.connect(settings.database_url)
            try:
                row = await conn.fetchrow(
                    """
                    SELECT retention FROM analytics_snapshots
                    WHERE retention IS NOT NULL
                    ORDER BY created_at DESC
                    LIMIT 1
                    """,
                )
                if row and row["retention"]:
                    import json

                    retention = json.loads(row["retention"]) if isinstance(row["retention"], str) else row["retention"]
                    return RetentionResponse(
                        video_id=video_id,
                        retention=retention,
                        point_count=len(retention),
                    )
            finally:
                await conn.close()
        except Exception:
            logger.warning("Could not fetch retention from DB, returning empty.")

    return RetentionResponse(
        video_id=video_id,
        retention=[],
        point_count=0,
    )


@router.post(
    "/performance-score",
    response_model=PerformanceScoreResponse,
    summary="Compute performance score from raw metrics",
)
async def calculate_performance_score(
    request: PerformanceScoreRequest,
) -> PerformanceScoreResponse:
    """Compute a performance score from raw metrics.

    Returns the weighted score plus a breakdown of all computed rates.
    """
    raw_metrics: dict[str, Any] = {
        "views": request.views,
        "likes": request.likes,
        "comments": request.comments,
        "shares": request.shares,
        "saves": request.saves,
        "reach": request.reach,
        "avg_watch_time": request.avg_watch_time,
        "duration": request.duration,
        "replays": request.replays,
    }

    if request.completion_rate is not None:
        raw_metrics["completion_rate"] = request.completion_rate

    normalised = normalize_metrics(raw_metrics, request.platform)
    rates = compute_rates(normalised)
    score = compute_performance_score(normalised)

    return PerformanceScoreResponse(
        score=score,
        rates=rates,
        normalised_metrics=normalised,
    )


@router.post(
    "/cycle-check",
    response_model=CycleCheckResponse,
    summary="Check if video cycle is complete",
)
async def check_cycle(request: CycleCheckRequest) -> CycleCheckResponse:
    """Check whether the user has completed a 20-video cycle.

    Part of the 100-Video Rule Engine — tracks videos in 20-video
    cycles and triggers Bayesian analysis at each boundary.
    """
    settings = get_settings()

    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail="Database not configured.",
        )

    try:
        import asyncpg

        conn = await asyncpg.connect(settings.database_url)

        try:
            total_videos = await conn.fetchval(
                """
                SELECT COUNT(DISTINCT content_piece_id)
                FROM analytics_snapshots
                WHERE user_id = $1 AND content_piece_id IS NOT NULL
                """,
                request.user_id,
            )

            latest_cycle = await conn.fetchval(
                """
                SELECT COALESCE(MAX(cycle_number), 0)
                FROM video_cycles
                WHERE user_id = $1
                """,
                request.user_id,
            )

            expected_for_next = (latest_cycle + 1) * 20
            total = total_videos or 0

            if total >= expected_for_next:
                return CycleCheckResponse(
                    cycle_complete=True,
                    cycle_number=latest_cycle + 1,
                    total_videos=total,
                )

            return CycleCheckResponse(
                cycle_complete=False,
                total_videos=total,
                next_cycle_at=expected_for_next,
                videos_remaining=expected_for_next - total,
            )

        finally:
            await conn.close()

    except Exception as exc:
        logger.exception("Cycle check failed for user=%s", request.user_id)
        raise HTTPException(
            status_code=500,
            detail=f"Cycle check failed: {exc!s}",
        ) from exc


@router.post(
    "/manual-retention",
    response_model=ManualRetentionResponse,
    summary="Submit manual retention data (for IG/TikTok)",
)
async def submit_manual_retention(
    request: ManualRetentionRequest,
) -> ManualRetentionResponse:
    """Accept manually entered retention data for platforms that
    don't provide retention curves via API (Instagram, TikTok).

    The retention_data array should contain floats between 0.0 and 1.0,
    representing the percentage of viewers still watching at each point.
    """
    # Validate retention data
    if not request.retention_data:
        raise HTTPException(
            status_code=400,
            detail="retention_data must contain at least one data point.",
        )

    for i, val in enumerate(request.retention_data):
        if val < 0.0 or val > 1.0:
            raise HTTPException(
                status_code=400,
                detail=f"retention_data[{i}] = {val} is out of range [0.0, 1.0].",
            )

    settings = get_settings()

    if not settings.database_url:
        raise HTTPException(
            status_code=503,
            detail="Database not configured.",
        )

    try:
        import json

        import asyncpg

        conn = await asyncpg.connect(settings.database_url)

        try:
            # Update the most recent snapshot for this external_id
            # or insert if none exists
            updated = await conn.execute(
                """
                UPDATE analytics_snapshots
                SET retention = $1::jsonb
                WHERE user_id = $2
                  AND platform = $3
                  AND id = (
                    SELECT id FROM analytics_snapshots
                    WHERE user_id = $2 AND platform = $3
                    ORDER BY created_at DESC
                    LIMIT 1
                  )
                """,
                json.dumps(request.retention_data),
                request.user_id,
                request.platform,
            )

            if updated == "UPDATE 0":
                # No existing snapshot — log a warning
                logger.warning(
                    "No existing snapshot to update retention for user=%s, platform=%s",
                    request.user_id,
                    request.platform,
                )
                return ManualRetentionResponse(
                    status="warning",
                    message="No existing analytics snapshot found. Run a sync first, then submit retention data.",
                )

            return ManualRetentionResponse(
                status="success",
                message=f"Retention data ({len(request.retention_data)} points) stored for {request.platform}.",
            )

        finally:
            await conn.close()

    except Exception as exc:
        logger.exception("Failed to store manual retention data")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to store retention data: {exc!s}",
        ) from exc
