"""Base agent abstraction — all Genesis agents inherit from this."""

from abc import ABC, abstractmethod
from typing import Any

import anthropic


class BaseAgent(ABC):
    """Abstract base for every Genesis AI agent.

    Each agent wraps a specific *skill* — a set of markdown instructions that
    tell Claude how to behave for a particular task (research, scripting,
    strategy, etc.).  This follows the OpenClaw "skill-as-instructions" pattern.
    """

    def __init__(
        self,
        client: anthropic.Anthropic,
        model: str,
        skill_instructions: str,
    ) -> None:
        self.client = client
        self.model = model
        self.skill_instructions = skill_instructions

    # ------------------------------------------------------------------
    # Abstract interface
    # ------------------------------------------------------------------

    @abstractmethod
    async def execute(self, context: dict[str, Any], input_data: dict[str, Any]) -> dict[str, Any]:
        """Run the agent's core task.

        Parameters
        ----------
        context:
            Shared state such as Creator Vision, user preferences, etc.
        input_data:
            Task-specific payload (e.g. topic for research, script brief).

        Returns
        -------
        dict with at least a ``result`` key.
        """
        ...

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _build_messages(
        self,
        system_prompt: str,
        user_input: str,
    ) -> list[dict[str, Any]]:
        """Construct the messages list for a Claude API call.

        The system prompt is kept separate (passed via the ``system``
        parameter) so the returned list contains only user/assistant turns.
        """
        return [
            {"role": "user", "content": user_input},
        ]

    def _call_claude(
        self,
        messages: list[dict[str, Any]],
        *,
        system: str | None = None,
        tools: list[dict[str, Any]] | None = None,
        max_tokens: int = 4096,
    ) -> anthropic.types.Message:
        """Send a request to the Anthropic Messages API.

        Parameters
        ----------
        messages:
            Conversation turns (user / assistant).
        system:
            Optional system prompt.
        tools:
            Optional tool definitions for function-calling.
        max_tokens:
            Response length cap.
        """
        kwargs: dict[str, Any] = {
            "model": self.model,
            "max_tokens": max_tokens,
            "messages": messages,
        }
        if system is not None:
            kwargs["system"] = system
        if tools is not None:
            kwargs["tools"] = tools

        return self.client.messages.create(**kwargs)
