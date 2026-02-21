"""Scriptwriter Agent — generates scripts, hooks, and captions.

Uses Sonnet for all generation tasks.  Supports streaming output for
real-time script generation in the frontend.
"""

import json
from collections.abc import AsyncIterator
from typing import Any

import anthropic

from ..claude.model_router import ModelTier, get_model
from ..claude.prompt_cache import PromptCacheManager
from ..skills.skill_loader import load_skill
from .base import BaseAgent


class ScriptwriterAgent(BaseAgent):
    """Agent responsible for content script generation.

    Capabilities
    ------------
    * ``generate_full_script`` — CREATE 6-Part Framework script (Sonnet).
    * ``generate_hooks`` — hook options for a topic (Sonnet).
    * ``regenerate_section`` — rewrite a specific script section (Sonnet).
    * ``write_caption`` — platform-optimised caption (Sonnet).
    * ``generate_full_script_stream`` — streaming version of script generation.
    """

    def __init__(self, client: anthropic.Anthropic) -> None:
        # Load all three relevant skill files
        self._script_skill = load_skill("script_framework")
        self._hook_skill = load_skill("hook_generation")
        self._caption_skill = load_skill("caption_writing")

        super().__init__(
            client=client,
            model=get_model(ModelTier.STANDARD),
            skill_instructions=self._script_skill,
        )
        self._cache_mgr = PromptCacheManager()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def generate_full_script(
        self,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Generate a complete CREATE 6-Part Framework script.

        Parameters
        ----------
        context:
            Must include: topic, pillar, mission, creator_vision.
            Optional: research_context, reservoir_items.

        Returns
        -------
        dict with script sections: hook, problem, promise, credibility,
        delivery_points, cta, and metadata.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        user_prompt = self._build_script_prompt(context)

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=4096)

        return self._parse_json_response(response)

    async def generate_full_script_stream(
        self,
        context: dict[str, Any],
    ) -> AsyncIterator[str]:
        """Stream a complete script generation, yielding text chunks.

        Parameters
        ----------
        context:
            Same as ``generate_full_script``.

        Yields
        ------
        str chunks of the generated script as they arrive.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        user_prompt = self._build_script_prompt(context, streaming=True)

        messages = self._build_messages("", user_prompt)

        with self.client.messages.stream(
            model=self.model,
            max_tokens=4096,
            system=system,
            messages=messages,
        ) as stream:
            for text in stream.text_stream:
                yield text

    async def generate_hooks(
        self,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Generate 3-5 hook options for a topic.

        Parameters
        ----------
        context:
            Must include: topic, pillar, mission, creator_vision.
            Optional: hook_type (to constrain generation).

        Returns
        -------
        dict with ``hooks`` key containing a list of hook objects.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        topic = context.get("topic", "")
        pillar = context.get("pillar", "")
        mission = context.get("mission", "")
        hook_type = context.get("hook_type")
        content_format = context.get("content_format", "short-form")

        hook_type_instruction = (
            f"Focus on {hook_type} hooks specifically."
            if hook_type
            else "Vary the hook types across suggestions."
        )

        user_prompt = (
            f"{self._hook_skill}\n\n"
            "---\n\n"
            f"Generate hooks for the following:\n"
            f"- Topic: {topic}\n"
            f"- Pillar: {pillar}\n"
            f"- Mission: {mission}\n"
            f"- Format: {content_format}\n"
            f"- {hook_type_instruction}\n\n"
            "Return a JSON object with a 'hooks' key containing an array of "
            "objects, each with: hook_text (string), hook_type (string), "
            "estimated_strength (integer 1-10).\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=1024)

        return self._parse_json_response(response)

    async def regenerate_section(
        self,
        section: str,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Regenerate a specific section of a script.

        Parameters
        ----------
        section:
            The section name to regenerate: hook, problem, promise,
            credibility, delivery_points, or cta.
        context:
            Must include: topic, pillar, mission, creator_vision.
            Should include: existing_script (the current full script).

        Returns
        -------
        dict with the regenerated section content.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        existing_script = context.get("existing_script", {})
        topic = context.get("topic", "")
        pillar = context.get("pillar", "")
        mission = context.get("mission", "")
        feedback = context.get("feedback", "")

        existing_json = json.dumps(existing_script, indent=2)

        user_prompt = (
            f"{self._script_skill}\n\n"
            "---\n\n"
            f"I need you to regenerate ONLY the '{section}' section of this script.\n\n"
            f"Topic: {topic}\n"
            f"Pillar: {pillar}\n"
            f"Mission: {mission}\n\n"
            f"Current script:\n{existing_json}\n\n"
        )

        if feedback:
            user_prompt += f"Creator feedback on this section: {feedback}\n\n"

        user_prompt += (
            f"Return a JSON object with a single key '{section}' containing "
            "the regenerated content. Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=2048)

        return self._parse_json_response(response)

    async def write_caption(
        self,
        script: dict[str, Any] | str,
        platform: str,
        context: dict[str, Any],
    ) -> dict[str, Any]:
        """Generate a platform-optimised caption.

        Parameters
        ----------
        script:
            The script content (dict or summary string) to create a caption for.
        platform:
            Target platform: instagram, tiktok, or youtube.
        context:
            Must include: mission, creator_vision.

        Returns
        -------
        dict with: caption_text, hashtags, character_count.
        """
        creator_vision = context.get("creator_vision", {})
        system = self._cache_mgr.build_cached_system(creator_vision)

        mission = context.get("mission", "")

        if isinstance(script, dict):
            script_text = json.dumps(script, indent=2)
        else:
            script_text = script

        user_prompt = (
            f"{self._caption_skill}\n\n"
            "---\n\n"
            f"Write a caption for the following content:\n\n"
            f"Platform: {platform}\n"
            f"Mission: {mission}\n\n"
            f"Script content:\n{script_text}\n\n"
            "Return a JSON object with keys: caption_text (string), "
            "hashtags (list of strings), character_count (integer).\n"
            "Return ONLY valid JSON, no other text."
        )

        messages = self._build_messages("", user_prompt)
        response = self._call_claude(messages, system=system, max_tokens=1024)

        return self._parse_json_response(response)

    # ------------------------------------------------------------------
    # BaseAgent interface
    # ------------------------------------------------------------------

    async def execute(
        self,
        context: dict[str, Any],
        input_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Dispatch to the appropriate scriptwriting method.

        Reads ``context["task_type"]`` to determine which method to call.
        """
        task_type = context.get("task_type", "generate_script")

        # Merge input_data into context for convenience
        merged = {**context, **input_data}

        match task_type:
            case "generate_script":
                result = await self.generate_full_script(merged)
                return {"result": result}

            case "generate_hooks":
                result = await self.generate_hooks(merged)
                return {"result": result}

            case "regenerate_section":
                section = input_data.get("section", "hook")
                result = await self.regenerate_section(section, merged)
                return {"result": result}

            case "generate_caption":
                script = input_data.get("script", "")
                platform = input_data.get("platform", "instagram")
                result = await self.write_caption(script, platform, merged)
                return {"result": result}

            case _:
                result = await self.generate_full_script(merged)
                return {"result": result}

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    def _build_script_prompt(
        self,
        context: dict[str, Any],
        *,
        streaming: bool = False,
    ) -> str:
        """Build the user prompt for full script generation."""
        topic = context.get("topic", "")
        pillar = context.get("pillar", "")
        mission = context.get("mission", "")
        research_context = context.get("research_context")
        reservoir_items = context.get("reservoir_items")
        content_format = context.get("content_format", "short-form")

        prompt = (
            f"{self._script_skill}\n\n"
            "---\n\n"
            f"Generate a complete CREATE 6-Part Framework script:\n\n"
            f"- Topic: {topic}\n"
            f"- Pillar: {pillar}\n"
            f"- Mission: {mission}\n"
            f"- Format: {content_format}\n"
        )

        if research_context:
            research_text = (
                json.dumps(research_context, indent=2)
                if isinstance(research_context, (dict, list))
                else str(research_context)
            )
            prompt += f"\nResearch context:\n{research_text}\n"

        if reservoir_items:
            reservoir_text = (
                json.dumps(reservoir_items, indent=2)
                if isinstance(reservoir_items, (dict, list))
                else str(reservoir_items)
            )
            prompt += f"\nReservoir items to weave in:\n{reservoir_text}\n"

        if streaming:
            prompt += (
                "\nWrite the script in order: Hook, Problem, Promise, "
                "Credibility, Delivery Points, CTA. Use markdown headers "
                "for each section (## Hook, ## Problem, etc.)."
            )
        else:
            prompt += (
                "\nReturn a JSON object with these keys: "
                "hook (object with: text, hook_type), "
                "problem (string), promise (string), "
                "credibility (string), "
                "delivery_points (array of objects, each with: content, pacing, transition), "
                "cta (object with: text, cta_type), "
                "metadata (object with: estimated_word_count, target_format).\n"
                "Return ONLY valid JSON, no other text."
            )

        return prompt

    @staticmethod
    def _parse_json_response(response: anthropic.types.Message) -> Any:
        """Extract and parse JSON from a Claude response."""
        text = response.content[0].text.strip()
        # Handle responses wrapped in ```json ... ``` code blocks
        if text.startswith("```"):
            lines = text.split("\n")
            text = "\n".join(lines[1:-1]).strip()
        return json.loads(text)
