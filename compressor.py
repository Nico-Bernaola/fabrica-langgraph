"""Sends the AI calls through Headroom, which compresses the context.

`headroom wrap` only wraps programs it knows (Claude Code, Codex...).
For your own code there is `headroom proxy`, which is what this file starts.
To turn it off: USE_HEADROOM=no in the .env file

It connects through a socket inside a private folder and not through a port: that way
no other program can pass itself off as Headroom and keep the key.

Headroom can only build addresses ending in /v1. Google's doesn't end like that,
so Google is reached directly. A local AI too.
"""

import atexit
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx2

from keys import KEY_VARIABLES, option
from providers import is_local

WAIT = 60

_lock = threading.Lock()
_process: subprocess.Popen | None = None
_client: httpx2.Client | None = None
_folder: str | None = None
_target = ""  # which provider the running Headroom points to
_failed = False


def _log(text: str):
    print(f"[headroom] {text}", file=sys.stderr)


def connection(direct: str) -> tuple[str, httpx2.Client | None]:
    """Address and client the model has to use. Starts Headroom if needed."""
    global _process, _client, _folder, _target, _failed
    if option("USE_HEADROOM", "yes").lower() in ("no", "0", "false") or not direct.endswith("/v1") or is_local(direct):
        return direct, None
    with _lock:
        if _target == direct and _client and _process and _process.poll() is None:
            return "http://localhost/v1", _client
        if _failed:
            return direct, None
        _clean()
        program = shutil.which("headroom")
        if not program:
            _failed = True
            _log("not installed; going straight to the provider")
            return direct, None

        _log("starting, it takes about 15 seconds...")
        _folder = tempfile.mkdtemp(prefix="factory-")  # only your user can get in
        socket = str(Path(_folder) / "headroom.sock")
        env = {k: v for k, v in os.environ.items() if k not in KEY_VARIABLES}
        env["HEADROOM_BEACON"] = "off"  # send no usage statistics
        _process = subprocess.Popen(
            [
                program, "proxy",
                "--uds", socket,
                "--openai-api-url", direct,
                "--provider-name", "AI",
                "--mode", "cache",
                "--no-ccr",  # inject no tools our agents don't know
                "--no-cache",  # repeat no saved replies across conversations
                "--no-subscription-tracking",
            ],
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        client = httpx2.Client(transport=httpx2.HTTPTransport(uds=socket), timeout=30)
        deadline = time.monotonic() + WAIT
        while time.monotonic() < deadline and _process.poll() is None:
            try:
                if client.get("http://localhost/livez").is_success:
                    _client, _target = client, direct
                    _log("ready")
                    return "http://localhost/v1", _client
            except httpx2.HTTPError:
                pass
            time.sleep(0.5)
        client.close()
        _failed = True
        _clean()
        _log("it didn't start; going straight to the provider")
        return direct, None


def _clean():
    global _process, _client, _folder
    if _client:
        _client.close()
    if _process and _process.poll() is None:
        _process.terminate()
        try:
            _process.wait(10)
        except subprocess.TimeoutExpired:
            _process.kill()
    if _folder:
        shutil.rmtree(_folder, ignore_errors=True)
    _process = _client = _folder = None


atexit.register(_clean)
close = _clean
