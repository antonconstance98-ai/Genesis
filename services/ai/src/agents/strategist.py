"""Strategist Agent — topic suggestions and content strategy.

Uses Sonnet for balanced generation of strategic recommendations.
"""

import json
from typing import Any

import anthropic

from ..claude.model_router import ModelTier, get_model
from ..claude.prompt_cache import PromptCacheManager
from ..skills.skill_loader import load_skill
from .base import BaseAgent


class StrategistAgent(BaseAgent):
    """Agent responsible for content strategy and topic suggestions.

    Capabilities
    ------------
    * ``suggest_topics`` — generate 5-7 topic suggestions (Sonnet).
    """

    def __init__(self, client: anthropic.Anthropic) -> None:
        skill_text = load_skill("topic_suggestion")
        super().__init__(
            client=client,
            model=get_model(ModelTier.STANDARD),
            skill_instructions=skill_text,
        )
        self._cache_mgr = PromptCacheManager()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def suggest_topics(
        self,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Generate 5-7 topic suggestions for the creator.

        Parameters
        ----------
        context:
            Must include: creator_vision, content_pillars.
            Optional: recent_content, analytics_data, current_trends.

        Returns
        -------
        dict with ``suggestions`` key containing a list of topic objects.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        pillars = context.get("content_pillars", [])
        recent_content = context.get("recent_content", [])
        analytics_data = context.get("analytics_data")
        current_trends = context.get("current_trends")

        user_prompt = (
            f"{self.skill_instructions}\n\n"
            "---\n\n"
            "Generate topic suggestions based on the following context:\n\n"
            f"Content pillars: {json.dumps(pillars)}\n\n"
            f"Recent content history:\n{json.dumps(recent_content, indent=2)}\n\n"
        )

        if analytics_data:
            user_prompt += (
                f"Analytics data:\n{json.dumps(analytics_data, indent=2)}\n\n"
            )

        if current_trends:
            user_prompt += (
                f"Current trends in the creator's niche:\n{json.dumps(current_trends)}\n\n"
            )

        user_prompt += (
            "Return a JSON object with a 'suggestions' key containing an array "
            "of 5-7 objects, each with: title (string), pillar (string), "
            "mission (string: attract/nurture/position/convert), angle (string), "
            "estimated_appeal (integer 1-10), reasoning (string), "
            "hook_idea (string).\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=4096)

        return self._parse_json_response(response)

    # ------------------------------------------------------------------
    # BaseAgent interface
    # ------------------------------------------------------------------

    async def execute(
        self,
        context: dict[str, Any],
        input_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Dispatch to the appropriate strategy method."""
        merged = {**context, **input_data}
        result = await self.suggest_topics(merged)
        return {"result": result}

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _parse_json_response(response: anthropic.types.Message) -> Any:
        """Extract and parse JSON from a Claude response."""
        text = response.content[0].text.strip()
        if text.startswith("```"):
            lines = text.split("\n")
            text = "\n".join(lines[1:-1]).strip()
        return json.loads(text)
