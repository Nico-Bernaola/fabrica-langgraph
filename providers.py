"""The AI providers the game knows.

All of them are used with the same request format, OpenAI's, which Anthropic and Google
also accept. "other" covers any compatible service, or an AI running on your own
computer (Ollama, LM Studio).
"""

from typing import NamedTuple
from urllib.parse import urlsplit


class Provider(NamedTuple):
    name: str
    url: str
    model: str  # the recommended one: the smallest and cheapest
    # Ways to ask it not to reason, in order. When the key is saved, the game finds out which one it accepts.
    no_reasoning: tuple[dict, ...]
    prefixes: tuple[str, ...] = ()  # how its keys start, if it is unmistakable


_EFFORTS = tuple({"reasoning_effort": e} for e in ("none", "minimal", "low"))

PROVIDERS = {
    # A single account for models from many companies. It is the only one that allows connecting by signing in.
    "openrouter": Provider("OpenRouter", "https://openrouter.ai/api/v1", "openai/gpt-6-luna", _EFFORTS, ("sk-or-",)),
    "openai": Provider("OpenAI", "https://api.openai.com/v1", "gpt-6-luna", _EFFORTS),
    "anthropic": Provider("Anthropic", "https://api.anthropic.com/v1", "claude-haiku-5-5",
                          ({"extra_body": {"thinking": {"type": "disabled"}}},), ("sk-ant-",)),
    "google": Provider("Google", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash-lite",
                       _EFFORTS, ("AIza",)),
    "other": Provider("Other", "", "", _EFFORTS[:1]),
}


def is_local(url: str) -> bool:
    return urlsplit(url).hostname in ("localhost", "127.0.0.1", "::1")


def valid_url(url: str) -> bool:
    """The key only travels encrypted (https), unless the AI is on this same computer."""
    try:
        parts = urlsplit(url)
        parts.port  # fails if the port isn't a number
    except ValueError:
        return False
    return bool(
        parts.hostname and url.isascii() and url.isprintable() and " " not in url
        and not (parts.username or parts.password or parts.query or parts.fragment)
        and (parts.scheme == "https" or (parts.scheme == "http" and is_local(url)))
    )


def owner_of(key: str) -> str | None:
    """Which provider a key belongs to, if the way it starts gives it away."""
    return next((id_ for id_, p in PROVIDERS.items() if p.prefixes and key.startswith(p.prefixes)), None)
