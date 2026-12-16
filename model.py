"""The AI model the machines use, whichever the provider."""

import openai
from langchain_openai import ChatOpenAI
from langchain_openai.chat_models.base import BaseChatOpenAI

import compressor
import keys
from keys import Connection
from providers import PROVIDERS

# Room to think for a model that won't answer without reasoning. Those tokens are charged too.
MARGIN = 2000


def _build(c: Connection, extras: dict, max_tokens: int, url: str, client=None, **options) -> BaseChatOpenAI:
    reasons = extras.get("reasoning_effort") != "none" and "extra_body" not in extras
    # OpenAI asks for the cap under a new name (max_completion_tokens); everyone else understands the old one.
    kind = ChatOpenAI if c.provider == "openai" else BaseChatOpenAI
    return kind(
        model=c.model,
        base_url=url,
        http_client=client,
        api_key=c.key,
        max_tokens=max_tokens + (MARGIN if reasons else 0),  # spending ceiling per reply
        use_responses_api=False,
        **{"timeout": 30, "max_retries": 2, "stream_usage": True, **options},
        **extras,
    )


def create_model(max_tokens: int = 600) -> BaseChatOpenAI:
    c = keys.read()
    # A key typed by hand in .env didn't go through try_out(): the first form is assumed.
    extras = c.extras if c.extras is not None else PROVIDERS[c.provider].no_reasoning[0]
    url, client = compressor.connection(c.url)
    return _build(c, extras, max_tokens, url, client)


def try_out(c: Connection) -> dict:
    """Makes a minimal request, straight to the provider, and returns the extras it accepts.

    Lets openai errors through: the caller decides what to say.
    """
    attempts = [*PROVIDERS[c.provider].no_reasoning, {}]
    for extras in attempts:
        try:
            _build(c, extras, 16, c.url, timeout=25, max_retries=0).invoke("ok")
            return extras
        except (openai.BadRequestError, openai.UnprocessableEntityError):
            if extras == attempts[-1]:
                raise
    raise AssertionError("unreachable")
