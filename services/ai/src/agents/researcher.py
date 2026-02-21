"""Researcher Agent — analyses and categorises research items.

Uses Haiku for fast categorisation and Sonnet for deep analysis.
Follows the OpenClaw agent-isolation pattern: the Researcher only handles
research-related tasks and delegates everything else back to the Commander.
"""

import json
from typing import Any

import anthropic

from ..claude.model_router import ModelTier, get_model
from ..claude.prompt_cache import PromptCacheManager
from ..skills.skill_loader import load_skill
from .base import BaseAgent


class ResearcherAgent(BaseAgent):
    """Agent responsible for analysing and categorising research content.

    Capabilities
    ------------
    * ``analyze_item`` — deep analysis of a single research item (Sonnet).
    * ``categorize`` — lightweight categorisation of multiple items (Haiku).
    * ``score_relevance`` — score a research item against content pillars (Haiku).
    """

    def __init__(self, client: anthropic.Anthropic) -> None:
        skill_text = load_skill("research_analysis")
        super().__init__(
            client=client,
            model=get_model(ModelTier.STANDARD),
            skill_instructions=skill_text,
        )
        self._haiku_model = get_model(ModelTier.FAST)
        self._cache_mgr = PromptCacheManager()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def analyze_item(
        self,
        raw_content: str,
        creator_vision: dict[str, Any],
    ) -> dict[str, Any]:
        """Perform deep analysis of a single research item.

        Uses Sonnet for thorough analysis.

        Parameters
        ----------
        raw_content:
            The raw text of the research item (article, post, paper, etc.).
        creator_vision:
            The creator's vision document.

        Returns
        -------
        Structured analysis dict with keys: title, summary,
        pillar_alignment, content_potential_score, content_angles,
        key_data_points, saturation_flag.
        """
        system = self._cache_mgr.build_cached_system(creator_vision)

        user_prompt = (
            f"{self.skill_instructions}\n\n"
            "---\n\n"
            "Analyze the following research item and return your analysis as a "
            "JSON object with these keys: title, summary, pillar_alignment "
            "(object mapping pillar names to scores 0-100), "
            "content_potential_score (1-100), content_angles (list of strings), "
            "key_data_points (list of strings), saturation_flag (boolean).\n\n"
            "Return ONLY valid JSON, no other text.\n\n"
            f"<research_item>\n{raw_content}\n</research_item>"
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=2048)

        return self._parse_json_response(response)

    async def categorize(
        self,
        items: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        """Quickly categorise multiple research items.

        Uses Haiku for fast, cheap categorisation.

        Parameters
        ----------
        items:
            List of research items, each with at least a ``content`` key.

        Returns
        -------
        List of dicts, each with ``index``, ``category``, and ``tags`` keys.
        """
        items_text = "\n\n---\n\n".join(
            f"Item {i}: {item.get('content', item.get('text', ''))}"
            for i, item in enumerate(items)
        )

        system = (
            "You are a research categoriser. For each item, return a JSON array "
            "of objects with keys: index (int), category (string), tags (list of strings). "
            "Categories: trending, evergreen, data_report, opinion, tutorial, case_study, news. "
            "Return ONLY valid JSON."
        )

        messages = self._build_messages("", items_text)
        # Use Haiku for categorisation
        kwargs: dict[str, Any] = {
            "model": self._haiku_model,
            "max_tokens": 2048,
            "messages": messages,
            "system": system,
        }
        response = self.client.messages.create(**kwargs)

        return self._parse_json_response(response)

    async def score_relevance(
        self,
        item: dict[str, Any],
        pillars: list[str],
    ) -> dict[str, int]:
        """Score a research item's relevance to each content pillar.

        Uses Haiku for fast scoring.

        Parameters
        ----------
        item:
            Research item with at least a ``content`` key.
        pillars:
            List of the creator's content pillar names.

        Returns
        -------
        Dict mapping each pillar name to a relevance score (0-100).
        """
        system = (
            "You are a relevance scorer. Given a research item and a list of "
            "content pillars, score the item's relevance to each pillar from "
            "0-100. Return ONLY a JSON object mapping pillar names to scores."
        )

        user_prompt = (
            f"Content pillars: {json.dumps(pillars)}\n\n"
            f"Research item:\n{item.get('content', item.get('text', ''))}"
        )

        messages = self._build_messages("", user_prompt)
        kwargs: dict[str, Any] = {
            "model": self._haiku_model,
            "max_tokens": 512,
            "messages": messages,
            "system": system,
        }
        response = self.client.messages.create(**kwargs)

        return self._parse_json_response(response)

    # ------------------------------------------------------------------
    # BaseAgent interface
    # ------------------------------------------------------------------

    async def execute(
        self,
        context: dict[str, Any],
        input_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Dispatch to the appropriate research method.

        Reads ``context["task_type"]`` to determine which method to call:
        - ``"analyze_research"`` -> ``analyze_item``
        - ``"categorize_research"`` -> ``categorize``
        - ``"score_relevance"`` -> ``score_relevance``
        """
        task_type = context.get("task_type", "analyze_research")
        creator_vision = context.get("creator_vision", {})

        match task_type:
            case "analyze_research":
                raw_content = input_data.get("raw_content", "")
                result = await self.analyze_item(raw_content, creator_vision)
                return {"result": result}

            case "categorize_research":
                items = input_data.get("items", [])
                result = await self.categorize(items)
                return {"result": result}

            case "score_relevance":
                item = input_data.get("item", {})
                pillars = input_data.get("pillars", [])
                result = await self.score_relevance(item, pillars)
                return {"result": result}

            case _:
                result = await self.analyze_item(
                    input_data.get("raw_content", ""),
                    creator_vision,
                )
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
            # Remove first and last lines (``` markers)
            text = "\n".join(lines[1:-1]).strip()
        return json.loads(text)
