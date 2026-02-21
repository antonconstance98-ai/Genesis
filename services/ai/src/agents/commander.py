"""Commander Agent — orchestrator that routes tasks to specialist agents.

The Commander receives high-level tasks from the API layer and dispatches
them to the appropriate specialist agent (Researcher, Scriptwriter, Analyst).
It uses Haiku for routing decisions to keep orchestration costs minimal.
"""

from typing import Any

import anthropic

from ..claude.model_router import ModelTier, get_model
from ..claude.prompt_cache import PromptCacheManager
from ..skills.skill_loader import load_skill
from .base import BaseAgent


# Maps incoming task types to the agent + method that should handle them.
_TASK_ROUTING: dict[str, dict[str, str]] = {
    "generate_script": {"agent": "scriptwriter", "method": "generate_full_script"},
    "generate_hooks": {"agent": "scriptwriter", "method": "generate_hooks"},
    "generate_caption": {"agent": "scriptwriter", "method": "write_caption"},
    "analyze_research": {"agent": "researcher", "method": "analyze_item"},
    "categorize_research": {"agent": "researcher", "method": "categorize"},
    "suggest_topics": {"agent": "strategist", "method": "suggest_topics"},
    "generate_brief": {"agent": "analyst", "method": "generate_weekly_brief"},
    "detect_patterns": {"agent": "analyst", "method": "detect_patterns"},
    "assess_burnout": {"agent": "analyst", "method": "assess_burnout"},
}


class CommanderAgent(BaseAgent):
    """Orchestrator agent that routes tasks to specialist agents.

    Uses Haiku for lightweight routing decisions.  The Commander does not
    perform content generation itself — it identifies the correct specialist
    and delegates.
    """

    def __init__(self, client: anthropic.Anthropic) -> None:
        super().__init__(
            client=client,
            model=get_model(ModelTier.FAST),
            skill_instructions="",  # Commander doesn't use a skill file
        )
        self._cache_mgr = PromptCacheManager()
        self._agents: dict[str, BaseAgent] = {}

    # ------------------------------------------------------------------
    # Agent registry
    # ------------------------------------------------------------------

    def register_agent(self, name: str, agent: BaseAgent) -> None:
        """Register a specialist agent that the Commander can delegate to."""
        self._agents[name] = agent

    def get_agent(self, name: str) -> BaseAgent:
        """Retrieve a registered agent by name.

        Raises
        ------
        KeyError
            If no agent with that name has been registered.
        """
        if name not in self._agents:
            raise KeyError(
                f"Agent '{name}' is not registered. "
                f"Available: {list(self._agents.keys())}"
            )
        return self._agents[name]

    # ------------------------------------------------------------------
    # Routing
    # ------------------------------------------------------------------

    def route_task(self, task: str) -> dict[str, str]:
        """Determine which agent and method should handle *task*.

        Parameters
        ----------
        task:
            A task type string (e.g. ``"generate_script"``).

        Returns
        -------
        dict with ``agent`` and ``method`` keys.

        Raises
        ------
        ValueError
            If the task type is not recognised.
        """
        if task in _TASK_ROUTING:
            return _TASK_ROUTING[task]

        # Fall back to asking Haiku to classify the task.
        return self._classify_task_with_ai(task)

    def _classify_task_with_ai(self, task_description: str) -> dict[str, str]:
        """Use Haiku to classify an ambiguous task description.

        Returns a best-effort routing dict.  If the model cannot classify
        the task, it defaults to the scriptwriter agent.
        """
        system = (
            "You are a task router. Given a task description, respond with ONLY "
            "a JSON object with two keys: 'agent' (one of: scriptwriter, researcher, "
            "analyst, strategist) and 'method' (the method name to call). "
            "Do not include any other text."
        )
        messages = self._build_messages(system, task_description)
        response = self._call_claude(messages, system=system, max_tokens=100)

        # Parse the response text as JSON
        import json

        try:
            text = response.content[0].text.strip()
            return json.loads(text)
        except (json.JSONDecodeError, IndexError, KeyError):
            # Default fallback
            return {"agent": "scriptwriter", "method": "generate_full_script"}

    # ------------------------------------------------------------------
    # Execution
    # ------------------------------------------------------------------

    async def execute(
        self,
        context: dict[str, Any],
        input_data: dict[str, Any],
    ) -> dict[str, Any]:
        """Route and execute a task through the appropriate specialist agent.

        Parameters
        ----------
        context:
            Shared state — must include ``creator_vision`` and ``task_type``.
        input_data:
            Task-specific payload forwarded to the specialist agent.

        Returns
        -------
        dict with the specialist agent's result.
        """
        task_type = context.get("task_type", "")
        routing = self.route_task(task_type)

        agent_name = routing["agent"]
        agent = self.get_agent(agent_name)

        return await agent.execute(context, input_data)
