"""Analyst Agent — performance briefs, pattern detection, and burnout assessment.

Uses Sonnet for weekly briefs and Opus for deep pattern analysis.
"""

import json
from typing import Any

import anthropic

from ..claude.model_router import ModelTier, get_model
from ..claude.prompt_cache import PromptCacheManager
from ..skills.skill_loader import load_skill
from .base import BaseAgent


class AnalystAgent(BaseAgent):
    """Agent responsible for content analytics and creator wellness.

    Capabilities
    ------------
    * ``generate_weekly_brief`` — natural-language performance brief (Sonnet).
    * ``detect_patterns`` — Bayesian pattern analysis across a cycle (Opus).
    * ``assess_burnout`` — creator wellness assessment (Sonnet).
    """

    def __init__(self, client: anthropic.Anthropic) -> None:
        # Load all three relevant skill files
        self._brief_skill = load_skill("performance_brief")
        self._pattern_skill = load_skill("pattern_detection")
        self._burnout_skill = load_skill("burnout_assessment")

        super().__init__(
            client=client,
            model=get_model(ModelTier.STANDARD),
            skill_instructions=self._brief_skill,
        )
        self._opus_model = get_model(ModelTier.DEEP)
        self._cache_mgr = PromptCacheManager()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def generate_weekly_brief(
        self,
        data: dict[str, Any],
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Generate a natural-language weekly performance brief.

        Uses Sonnet for balanced quality and cost.

        Parameters
        ----------
        data:
            Analytics data including: metrics (views, engagement, retention),
            content_history (list of published content with metadata),
            previous_period (optional comparison data).
        context:
            Must include: creator_vision.

        Returns
        -------
        dict with: brief_text (string), key_metrics (dict),
        top_performers (list), recommendations (list).
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        analytics_json = json.dumps(data.get("metrics", {}), indent=2)
        content_json = json.dumps(data.get("content_history", []), indent=2)
        previous_json = json.dumps(data.get("previous_period", {}), indent=2)

        user_prompt = (
            f"{self._brief_skill}\n\n"
            "---\n\n"
            "Generate a weekly performance brief based on this data.\n\n"
            f"Analytics data:\n{analytics_json}\n\n"
            f"Content published this period:\n{content_json}\n\n"
            f"Previous period data (for comparison):\n{previous_json}\n\n"
            "Return a JSON object with these keys:\n"
            "- brief_text: the full natural-language brief (3-5 paragraphs, markdown formatted)\n"
            "- key_metrics: object with top-line numbers\n"
            "- top_performers: array of objects (title, metric, reason)\n"
            "- recommendations: array of specific, actionable strings\n"
            "- mission_balance: object with actual percentages for attract/nurture/position/convert\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=4096)

        return self._parse_json_response(response)

    async def detect_patterns(
        self,
        cycle_data: dict[str, Any],
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Detect performance patterns across a content cycle.

        Uses Opus for maximum analytical depth (Bayesian reasoning,
        confidence calibration).

        Parameters
        ----------
        cycle_data:
            Performance data for a 20-video cycle including per-video
            metrics, hook types, pillars, missions, durations, posting times.
        context:
            Must include: creator_vision.

        Returns
        -------
        dict with: patterns (list of pattern objects), experiments (list),
        diminishing_returns (list).
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        cycle_json = json.dumps(cycle_data, indent=2)

        user_prompt = (
            f"{self._pattern_skill}\n\n"
            "---\n\n"
            "Analyze the following content cycle data for patterns.\n\n"
            f"Cycle data ({len(cycle_data.get('videos', []))} videos):\n{cycle_json}\n\n"
            "Return a JSON object with these keys:\n"
            "- patterns: array of objects, each with: description (string), "
            "confidence (float 0.0-1.0), evidence (array of strings), "
            "actionable_insight (string)\n"
            "- experiments: array of objects, each with: hypothesis (string), "
            "change (string), measure (string), sample_size (int)\n"
            "- diminishing_returns: array of objects, each with: content_type (string), "
            "signal (string), suggestion (string)\n"
            "- sample_size_note: string noting any data limitations\n"
            "Only include patterns with confidence > 0.70.\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        # Use Opus for deep pattern analysis
        kwargs: dict[str, Any] = {
            "model": self._opus_model,
            "max_tokens": 4096,
            "messages": messages,
            "system": system,
        }
        response = self.client.messages.create(**kwargs)

        return self._parse_json_response(response)

    async def assess_burnout(
        self,
        data: dict[str, Any],
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Assess creator burnout risk.

        Uses Sonnet for empathetic, nuanced assessment.

        Parameters
        ----------
        data:
            Must include: posting_frequency (list of posting dates/counts).
            Optional: vision_review_responses, content_quality_trends.
        context:
            Must include: creator_vision.

        Returns
        -------
        dict with: risk_level (int 0-100), risk_factors (list),
        assessment (string), recommendations (list).
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        posting_json = json.dumps(data.get("posting_frequency", []), indent=2)
        reviews_json = json.dumps(data.get("vision_review_responses", []), indent=2)
        quality_json = json.dumps(data.get("content_quality_trends", []), indent=2)

        user_prompt = (
            f"{self._burnout_skill}\n\n"
            "---\n\n"
            "Assess burnout risk based on the following data.\n\n"
            f"Posting frequency:\n{posting_json}\n\n"
            f"Vision review responses:\n{reviews_json}\n\n"
            f"Content quality trends:\n{quality_json}\n\n"
            "Return a JSON object with these keys:\n"
            "- risk_level: integer 0-100\n"
            "- risk_category: 'low' (0-30), 'medium' (30-60), or 'high' (60-100)\n"
            "- risk_factors: array of objects, each with: factor (string), "
            "severity (string: low/medium/high), detail (string)\n"
            "- assessment: string (2-3 paragraph natural language assessment, empathetic tone)\n"
            "- recommendations: array of specific, achievable recommendation strings (3-5)\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=2048)

        return self._parse_json_response(response)

    # ------------------------------------------------------------------
    # BaseAgent interface
    # ------------------------------------------------------------------

    async def execute(
        self,
        context: dict[str, Any],
        input_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Dispatch to the appropriate analytics method.

        Reads ``context["task_type"]`` to determine which method to call.
        """
        task_type = context.get("task_type", "generate_brief")

        match task_type:
            case "generate_brief":
                result = await self.generate_weekly_brief(input_data, context)
                return {"result": result}

            case "detect_patterns":
                result = await self.detect_patterns(input_data, context)
                return {"result": result}

            case "assess_burnout":
                result = await self.assess_burnout(input_data, context)
                return {"result": result}

            case _:
                result = await self.generate_weekly_brief(input_data, context)
                return {"result": result}

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _parse_json_response(response: anthropic.types.Message) -> Any:
        """Extract and parse JSON from a Claude response."""
        text = response.content[0].text.strip()
        # Handle responses wrapped in ```json ... ``` code blocks
        if text.startswith("```"):
            lines = text.split("\n")
            text = "\n".join(lines[1:-1]).strip()
        return json.loads(text)
