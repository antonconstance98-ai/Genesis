"""Pydantic v2 request/response models for the Genesis AI service."""

from typing import Any

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Shared / Common
# ---------------------------------------------------------------------------


class CreatorVision(BaseModel):
    """The creator's brand identity document passed with every AI call."""

    brand_voice: str = ""
    values: list[str] = Field(default_factory=list)
    audience: str = ""
    content_pillars: list[str] = Field(default_factory=list)
    uniqueness: str = ""
    mission_statement: str = ""
    extra: dict[str, Any] = Field(default_factory=dict)


class ResearchContext(BaseModel):
    """Optional research items to reference in generation."""

    items: list[dict[str, Any]] = Field(default_factory=list)
    summary: str = ""


class ReservoirItem(BaseModel):
    """A saved idea, quote, or data point from the Reservoir."""

    content: str
    source: str = ""
    tags: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Script endpoints
# ---------------------------------------------------------------------------


class ScriptGenerateRequest(BaseModel):
    """Request body for POST /api/v1/scripts/generate."""

    topic: str
    pillar: str
    mission: str = Field(description="attract | nurture | position | convert")
    creator_vision: CreatorVision
    content_format: str = Field(
        default="short-form",
        description="short-form | long-form",
    )
    research_context: ResearchContext | None = None
    reservoir_items: list[ReservoirItem] | None = None


class HookOption(BaseModel):
    hook_text: str
    hook_type: str
    estimated_strength: int = Field(ge=1, le=10)


class DeliveryPoint(BaseModel):
    content: str
    pacing: str = Field(description="fast | slow | pause")
    transition: str = ""


class HookSection(BaseModel):
    text: str
    hook_type: str


class CTASection(BaseModel):
    text: str
    cta_type: str


class ScriptMetadata(BaseModel):
    estimated_word_count: int = 0
    target_format: str = ""


class ScriptGenerateResponse(BaseModel):
    """Response body for POST /api/v1/scripts/generate."""

    hook: HookSection
    problem: str
    promise: str
    credibility: str
    delivery_points: list[DeliveryPoint]
    cta: CTASection
    metadata: ScriptMetadata = Field(default_factory=ScriptMetadata)


class RegenerateSectionRequest(BaseModel):
    """Request body for POST /api/v1/scripts/regenerate-section."""

    section: str = Field(
        description="hook | problem | promise | credibility | delivery_points | cta"
    )
    topic: str
    pillar: str
    mission: str
    creator_vision: CreatorVision
    existing_script: dict[str, Any] = Field(default_factory=dict)
    feedback: str = ""


class RegenerateSectionResponse(BaseModel):
    """Response — contains only the regenerated section."""

    section: str
    content: Any


class CaptionRequest(BaseModel):
    """Request body for POST /api/v1/scripts/caption."""

    script_content: str | dict[str, Any]
    platform: str = Field(description="instagram | tiktok | youtube")
    mission: str
    creator_vision: CreatorVision


class CaptionResponse(BaseModel):
    caption_text: str
    hashtags: list[str] = Field(default_factory=list)
    character_count: int = 0


class HooksRequest(BaseModel):
    """Request body for hook generation (used by the stream endpoint too)."""

    topic: str
    pillar: str
    mission: str
    creator_vision: CreatorVision
    hook_type: str | None = None
    content_format: str = "short-form"


class HooksResponse(BaseModel):
    hooks: list[HookOption]


# ---------------------------------------------------------------------------
# Research endpoints
# ---------------------------------------------------------------------------


class ResearchAnalyzeRequest(BaseModel):
    """Request body for POST /api/v1/research/analyze."""

    raw_content: str
    creator_vision: CreatorVision


class PillarAlignment(BaseModel):
    """Pillar-name -> score mapping (dynamic keys handled via dict)."""

    scores: dict[str, int] = Field(default_factory=dict)


class ResearchAnalyzeResponse(BaseModel):
    title: str
    summary: str
    pillar_alignment: dict[str, int]
    content_potential_score: int = Field(ge=1, le=100)
    content_angles: list[str]
    key_data_points: list[str]
    saturation_flag: bool = False


class BatchResearchRequest(BaseModel):
    """Request body for POST /api/v1/research/batch-analyze."""

    items: list[dict[str, Any]]
    creator_vision: CreatorVision


class BatchResearchResponse(BaseModel):
    results: list[ResearchAnalyzeResponse]


# ---------------------------------------------------------------------------
# Topic suggestion endpoints
# ---------------------------------------------------------------------------


class TopicSuggestionRequest(BaseModel):
    """Request body for POST /api/v1/suggestions/topics."""

    creator_vision: CreatorVision
    content_pillars: list[str]
    recent_content: list[dict[str, Any]] = Field(default_factory=list)
    analytics_data: dict[str, Any] | None = None
    current_trends: list[str] | None = None


class TopicSuggestion(BaseModel):
    title: str
    pillar: str
    mission: str
    angle: str
    estimated_appeal: int = Field(ge=1, le=10)
    reasoning: str
    hook_idea: str


class TopicSuggestionResponse(BaseModel):
    suggestions: list[TopicSuggestion]


# ---------------------------------------------------------------------------
# Brief / analytics endpoints
# ---------------------------------------------------------------------------


class WeeklyBriefRequest(BaseModel):
    """Request body for POST /api/v1/briefs/weekly."""

    creator_vision: CreatorVision
    metrics: dict[str, Any] = Field(default_factory=dict)
    content_history: list[dict[str, Any]] = Field(default_factory=list)
    previous_period: dict[str, Any] | None = None


class TopPerformer(BaseModel):
    title: str
    metric: str
    reason: str


class MissionBalance(BaseModel):
    attract: float = 0.0
    nurture: float = 0.0
    position: float = 0.0
    convert: float = 0.0


class WeeklyBriefResponse(BaseModel):
    brief_text: str
    key_metrics: dict[str, Any]
    top_performers: list[TopPerformer]
    recommendations: list[str]
    mission_balance: MissionBalance | None = None


class CycleAnalysisRequest(BaseModel):
    """Request body for POST /api/v1/briefs/cycle-analysis."""

    creator_vision: CreatorVision
    cycle_data: dict[str, Any]


class PatternItem(BaseModel):
    description: str
    confidence: float = Field(ge=0.0, le=1.0)
    evidence: list[str]
    actionable_insight: str


class ExperimentSuggestion(BaseModel):
    hypothesis: str
    change: str
    measure: str
    sample_size: int = 5


class DiminishingReturn(BaseModel):
    content_type: str
    signal: str
    suggestion: str


class CycleAnalysisResponse(BaseModel):
    patterns: list[PatternItem]
    experiments: list[ExperimentSuggestion]
    diminishing_returns: list[DiminishingReturn]
    sample_size_note: str = ""
