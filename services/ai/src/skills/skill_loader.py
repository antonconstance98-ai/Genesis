"""Skill loader — reads markdown instruction files from disk.

Skills follow the OpenClaw "skill-as-instructions" pattern: each skill is a
plain-text markdown file that tells Claude *how* to behave for a specific task
(research, scripting, strategy, etc.).

The instruction files live in ``src/skills/instructions/``.
"""

from pathlib import Path

_INSTRUCTIONS_DIR = Path(__file__).resolve().parent / "instructions"


def load_skill(skill_name: str) -> str:
    """Load a skill's markdown instructions by name.

    Parameters
    ----------
    skill_name:
        Filename stem (e.g. ``"research"`` loads ``instructions/research.md``).

    Returns
    -------
    The full text of the instruction file.

    Raises
    ------
    FileNotFoundError
        If no matching instruction file exists.
    """
    path = _INSTRUCTIONS_DIR / f"{skill_name}.md"
    if not path.exists():
        raise FileNotFoundError(
            f"Skill '{skill_name}' not found — expected file at {path}"
        )
    return path.read_text(encoding="utf-8")


def list_skills() -> list[str]:
    """Return the names of all available skill files (without extension).

    Returns an empty list if the instructions directory does not yet exist.
    """
    if not _INSTRUCTIONS_DIR.exists():
        return []
    return sorted(p.stem for p in _INSTRUCTIONS_DIR.glob("*.md"))
