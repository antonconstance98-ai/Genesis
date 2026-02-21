"""Performance Score Computation.

Computes a weighted performance score from normalised metrics.
Used across all platforms (YouTube, Instagram, TikTok) to produce
a comparable quality signal for content pieces.

Weight breakdown:
- Completion Rate: 0.30  (strongest signal of content quality)
- Share Rate:      0.25  (organic distribution / virality)
- Save Rate:       0.15  (high-intent engagement)
- Comment Rate:    0.10  (community engagement)
- Reach:           0.10  (discovery / algorithm favour)
- Replay Rate:     0.10  (rewatchability signal)
"""

import logging
from typing import Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Weight constants
# ---------------------------------------------------------------------------
WEIGHTS = {
    "completion_rate": 0.30,
    "share_rate": 0.25,
    "save_rate": 0.15,
    "comment_rate": 0.10,
    "reach_score": 0.10,
    "replay_rate": 0.10,
}


def compute_rates(metrics: dict[str, Any]) -> dict[str, float]:
    """Calculate rates from absolute numbers.

    Expects metrics to contain at least ``views``. Other fields
    are optional and default to 0.

    Returns a dict with computed rate values (0.0 - 1.0 range).
    """
    views = max(int(metrics.get("views", 0)), 1)  # Avoid division by zero

    shares = int(metrics.get("shares", 0))
    saves = int(metrics.get("saves", 0))
    comments = int(metrics.get("comments", 0))
    likes = int(metrics.get("likes", 0))
    reach = int(metrics.get("reach", 0))
    replays = int(metrics.get("replays", 0))
    avg_watch_time = float(metrics.get("avg_watch_time", 0))
    duration = float(metrics.get("duration", 0))

    # Completion rate: avg_watch_time / duration (capped at 1.0)
    completion_rate = 0.0
    if duration > 0 and avg_watch_time > 0:
        completion_rate = min(avg_watch_time / duration, 1.0)
    elif "completion_rate" in metrics:
        completion_rate = float(metrics["completion_rate"])

    # Share rate
    share_rate = shares / views

    # Save rate
    save_rate = saves / views

    # Comment rate
    comment_rate = comments / views

    # Reach score: reach / views (normalised; can exceed 1.0 for viral content)
    reach_score = min(reach / views, 1.0) if reach > 0 else 0.0

    # Replay rate
    replay_rate = replays / views if replays > 0 else 0.0

    return {
        "completion_rate": completion_rate,
        "share_rate": share_rate,
        "save_rate": save_rate,
        "comment_rate": comment_rate,
        "reach_score": reach_score,
        "replay_rate": replay_rate,
        "like_rate": likes / views,
    }


def compute_performance_score(metrics: dict[str, Any]) -> float:
    """Compute a weighted performance score from raw or pre-computed metrics.

    If the metrics dict contains rate fields (e.g. ``completion_rate``),
    those are used directly. Otherwise, rates are computed from absolute
    numbers via ``compute_rates``.

    Returns a score in the range [0.0, 1.0].
    """
    # Check if rates are pre-computed or need calculation
    has_rates = any(key in metrics for key in WEIGHTS)

    if has_rates:
        rates = {k: float(metrics.get(k, 0.0)) for k in WEIGHTS}
    else:
        rates = compute_rates(metrics)

    # Weighted sum
    score = sum(
        rates.get(metric, 0.0) * weight
        for metric, weight in WEIGHTS.items()
    )

    # Clamp to [0, 1]
    score = max(0.0, min(1.0, score))

    return round(score, 4)


def normalize_metrics(
    raw_metrics: dict[str, Any],
    platform: str,
) -> dict[str, Any]:
    """Normalise platform-specific metrics to a common format.

    Each platform has different field names and available metrics.
    This function maps them to the standard set used by
    ``compute_performance_score``.

    Common output fields:
    - views, likes, comments, shares, saves, reach
    - avg_watch_time, duration, replays
    - completion_rate (if computable)
    """
    normalised: dict[str, Any] = {
        "platform": platform,
        "views": 0,
        "likes": 0,
        "comments": 0,
        "shares": 0,
        "saves": 0,
        "reach": 0,
        "avg_watch_time": 0,
        "duration": 0,
        "replays": 0,
    }

    if platform == "youtube":
        normalised["views"] = int(raw_metrics.get("views", raw_metrics.get("viewCount", 0)))
        normalised["likes"] = int(raw_metrics.get("likes", raw_metrics.get("likeCount", 0)))
        normalised["comments"] = int(raw_metrics.get("comments", raw_metrics.get("commentCount", 0)))
        normalised["shares"] = int(raw_metrics.get("shares", 0))
        normalised["saves"] = int(raw_metrics.get("saves", 0))
        # YouTube provides retention curve, not avg_watch_time directly
        retention = raw_metrics.get("retention", [])
        if retention:
            # Average of retention curve as proxy for completion rate
            avg_retention = sum(retention) / len(retention)
            normalised["completion_rate"] = avg_retention
        normalised["retention"] = retention

    elif platform == "instagram":
        normalised["views"] = int(raw_metrics.get("views", 0))
        normalised["likes"] = int(raw_metrics.get("likes", raw_metrics.get("like_count", 0)))
        normalised["comments"] = int(raw_metrics.get("comments", raw_metrics.get("comments_count", 0)))
        normalised["shares"] = int(raw_metrics.get("shares", 0))
        normalised["saves"] = int(raw_metrics.get("saved", raw_metrics.get("saves", 0)))
        normalised["reach"] = int(raw_metrics.get("reach", 0))
        normalised["avg_watch_time"] = float(raw_metrics.get("ig_reels_avg_watch_time", 0))
        normalised["replays"] = int(raw_metrics.get("plays", 0)) - int(raw_metrics.get("views", 0))
        if normalised["replays"] < 0:
            normalised["replays"] = 0

    elif platform == "tiktok":
        normalised["views"] = int(raw_metrics.get("views", raw_metrics.get("view_count", 0)))
        normalised["likes"] = int(raw_metrics.get("likes", raw_metrics.get("like_count", 0)))
        normalised["comments"] = int(raw_metrics.get("comments", raw_metrics.get("comment_count", 0)))
        normalised["shares"] = int(raw_metrics.get("shares", raw_metrics.get("share_count", 0)))
        normalised["duration"] = float(raw_metrics.get("duration", 0))
        avg_wt = raw_metrics.get("avgWatchTime", raw_metrics.get("avg_watch_time"))
        if avg_wt is not None:
            normalised["avg_watch_time"] = float(avg_wt)

    else:
        logger.warning("Unknown platform '%s' — returning raw metrics as-is", platform)
        normalised.update(raw_metrics)

    return normalised
