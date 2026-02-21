"""Model routing — pick the right Claude model for every task type.

Cost-performance tiers
----------------------
* FAST    (Haiku 4.5)  — tagging, summarisation, categorisation  ~$1/M input
* STANDARD (Sonnet 4.6) — scripts, briefs, generation            ~$3/M input
* DEEP    (Opus 4.6)   — deep pattern analysis, Creator Vision   ~$5/M input
"""

from enum import Enum


class ModelTier(str, Enum):
    FAST = "fast"
    STANDARD = "standard"
    DEEP = "deep"


MODEL_MAP: dict[ModelTier, str] = {
    ModelTier.FAST: "claude-haiku-4-5-20251001",
    ModelTier.STANDARD: "claude-sonnet-4-5-20250929",
    ModelTier.DEEP: "claude-opus-4-6",
}


def get_model(tier: ModelTier) -> str:
    """Return the model identifier for the given performance tier."""
    return MODEL_MAP[tier]


# Maps logical task categories to the appropriate tier.
_TASK_TIER_MAP: dict[str, ModelTier] = {
    # FAST — cheap, high-throughput
    "categorization": ModelTier.FAST,
    "tagging": ModelTier.FAST,
    "summarization": ModelTier.FAST,
    "classification": ModelTier.FAST,
    # STANDARD — balanced
    "generation": ModelTier.STANDARD,
    "scripts": ModelTier.STANDARD,
    "briefs": ModelTier.STANDARD,
    "rewriting": ModelTier.STANDARD,
    # DEEP — maximum quality
    "analysis": ModelTier.DEEP,
    "patterns": ModelTier.DEEP,
    "creator_vision": ModelTier.DEEP,
    "strategy": ModelTier.DEEP,
}


def route_task(task_type: str) -> str:
    """Return the model string best suited for *task_type*.

    Falls back to STANDARD if the task type is not explicitly mapped.
    """
    tier = _TASK_TIER_MAP.get(task_type.lower(), ModelTier.STANDARD)
    return get_model(tier)
