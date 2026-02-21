"""Prompt-cache manager for Creator Vision context.

Anthropic's prompt caching lets us mark a prefix of the system prompt as
cacheable.  Because Creator Vision is included in *every* AI call for a given
user, caching it yields ~90% cost savings on the repeated context window.

Usage
-----
>>> from src.claude.prompt_cache import PromptCacheManager
>>> cache_mgr = PromptCacheManager()
>>> system = cache_mgr.build_cached_system(creator_vision_json)
>>> # Pass ``system`` to the Anthropic messages.create() call.
"""

import json
from typing import Any


class PromptCacheManager:
    """Build system messages with Anthropic cache-control breakpoints."""

    # The static preamble that precedes the per-user Creator Vision block.
    _SYSTEM_PREAMBLE = (
        "You are Genesis, an AI assistant for content creators. "
        "Every suggestion you make MUST align with the creator's vision below. "
        "Never propose ideas that contradict their stated values, audience, "
        "or content pillars.\n\n"
    )

    def build_cached_system(
        self,
        creator_vision_json: str | dict[str, Any],
    ) -> list[dict[str, Any]]:
        """Return a system message list with a cache_control breakpoint.

        The Creator Vision payload is placed inside a ``cache_control``
        block so the Anthropic API can reuse it across sequential requests
        for the same creator.

        Parameters
        ----------
        creator_vision_json:
            The creator's vision document — either a JSON string or a dict.

        Returns
        -------
        A list suitable for the ``system`` parameter of ``messages.create()``.
        """
        if isinstance(creator_vision_json, dict):
            vision_text = json.dumps(creator_vision_json, indent=2)
        else:
            vision_text = creator_vision_json

        return [
            {
                "type": "text",
                "text": self._SYSTEM_PREAMBLE,
            },
            {
                "type": "text",
                "text": f"<creator_vision>\n{vision_text}\n</creator_vision>",
                "cache_control": {"type": "ephemeral"},
            },
        ]
