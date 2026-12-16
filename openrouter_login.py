"""Connecting the AI by signing in to OpenRouter, without copying any key.

It is OAuth with PKCE (https://openrouter.ai/docs/guides/overview/auth/oauth):
the browser goes to OpenRouter, the person accepts and comes back with a single-use
code. The code is worthless without the `verifier`, which never leaves this program.
"""

import base64
import hashlib
import secrets
import time
from typing import NamedTuple
from urllib.parse import urlencode

import httpx2

AUTHORIZE = "https://openrouter.ai/auth"
EXCHANGE = "https://openrouter.ai/api/v1/auth/keys"
EXPIRES = 600  # seconds; OpenRouter's codes last the same
LIMIT = 5  # dollars: suggested cap for the key. The person can change it


class Attempt(NamedTuple):
    state: str
    verifier: str
    until: float


_attempt: Attempt | None = None  # one at a time: starting again cancels the previous one


def begin(callback: str) -> str:
    """Returns the address the browser has to go to."""
    global _attempt
    _attempt = Attempt(secrets.token_urlsafe(32), secrets.token_urlsafe(48), time.monotonic() + EXPIRES)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(_attempt.verifier.encode()).digest()).rstrip(b"=").decode()
    return f"{AUTHORIZE}?" + urlencode({
        "callback_url": callback,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
        "state": _attempt.state,
        "key_label": "Factory",
        "limit": LIMIT,
    })


def finish(code: str, state: str) -> str | None:
    """Exchanges the code for the key. None if the game didn't ask for this return, or it expired."""
    global _attempt
    attempt = _attempt
    # Without this, another page could connect the game to someone else's account.
    if not attempt or not secrets.compare_digest(attempt.state.encode(), state.encode()):
        return None
    _attempt = None
    if time.monotonic() > attempt.until:
        return None
    r = httpx2.post(
        EXCHANGE,
        json={"code": code, "code_verifier": attempt.verifier, "code_challenge_method": "S256"},
        timeout=20,
    )
    r.raise_for_status()
    return r.json()["key"]
