"""Where the AI connection lives: provider, address, model and key.

Preferred place: the operating system's keyring, which stores it encrypted and
opens with your session. The .env file still works, but there it is not encrypted.
The key is never put in environment variables, so that other programs don't inherit it.

Everything goes together in a single keyring entry: that way nobody can change the
address on the side and make the key travel to someone else's server.
"""

import json
import os
import re
import tempfile
from dataclasses import asdict, dataclass, field
from pathlib import Path

import keyring
from dotenv import dotenv_values
from keyring.errors import KeyringError, PasswordDeleteError

from providers import PROVIDERS, valid_url

# Each variable and the name it had before the code was translated: both are read.
OLD_NAMES = {"AI_KEY": "IA_CLAVE", "AI_PROVIDER": "IA_PROVEEDOR", "AI_MODEL": "IA_MODELO", "AI_URL": "IA_URL", "USE_HEADROOM": "USAR_HEADROOM"}
KEY_VARIABLES = ("AI_KEY", OLD_NAMES["AI_KEY"])
OLD_FIELDS = {"proveedor": "provider", "modelo": "model", "clave": "key"}
FILE = Path(__file__).parent / ".env"
# The service keeps its first name: changing it would lose the connections already saved.
SERVICE, USER = "fabrica-langgraph", "ia"
# Only keyrings that encrypt. `keyring` has others that store plain text.
SAFE = {
    "keyring.backends.SecretService": "el llavero del sistema",
    "keyring.backends.kwallet": "KWallet",
    "keyring.backends.macOS": "el Llavero de macOS",
    "keyring.backends.Windows": "el Administrador de credenciales de Windows",
}


class MissingKey(RuntimeError):
    pass


@dataclass(frozen=True)
class Connection:
    provider: str
    url: str
    model: str
    key: str = field(repr=False)  # so it doesn't show if someone prints it
    # What to send so it doesn't reason. None: not tried yet.
    extras: dict | None = None


def _provider_id(id_: str) -> str:
    return "other" if id_ == "otro" else id_


def option(name: str, default: str) -> str:
    """Reads an ordinary (not secret) option from the environment or the .env file."""
    values = dotenv_values(FILE)
    for n in (name, OLD_NAMES[name]):
        if value := os.getenv(n) or values.get(n):
            return value
    return default


def _candidates():
    current = keyring.get_keyring()
    return getattr(current, "backends", [current])


def safe_keyring():
    """This computer's encrypted keyring, or None if there isn't a trustworthy one."""
    # GNOME allows a keyring without a password: in that case it is stored as plain text.
    for file in (Path.home() / ".local/share/keyrings").glob("*.keyring"):
        try:
            if file.read_bytes()[:9] == b"[keyring]":
                return None
        except OSError:
            return None
    return next((b for b in _candidates() if type(b).__module__ in SAFE), None)


def _from_keyring() -> Connection | None:
    place = safe_keyring()
    try:
        saved = place.get_password(SERVICE, USER) if place else None
        if not saved:
            return None
        data = {OLD_FIELDS.get(k, k): v for k, v in json.loads(saved).items()}
        return Connection(**data | {"provider": _provider_id(data["provider"])})
    except (KeyringError, ValueError, TypeError, KeyError, AttributeError):
        return None


def _from_file() -> Connection | None:
    # Read only from the file, not from the environment: the address decides where the key travels.
    data = dotenv_values(FILE)
    get = lambda name: (data.get(name) or data.get(OLD_NAMES[name]) or "").strip()  # noqa: E731
    if not get("AI_KEY"):
        return None
    id_ = _provider_id(get("AI_PROVIDER").lower() or "openai")
    provider = PROVIDERS.get(id_)
    if not provider:
        return None
    url = (get("AI_URL") if id_ == "other" else provider.url).rstrip("/")
    model = get("AI_MODEL") or provider.model
    return Connection(id_, url, model, get("AI_KEY")) if model and valid_url(url) else None


def read() -> Connection:
    connection = _from_keyring() or _from_file()
    if not connection:
        raise MissingKey("No hay ninguna IA conectada. Conéctala en Ajustes, desde el menú")
    return connection


def status() -> dict:
    """Everything the interface may know. It never includes the key."""
    place = safe_keyring()
    in_keyring, in_file = _from_keyring(), _from_file()
    c = in_keyring or in_file
    return {
        "where": "keyring" if in_keyring else "file" if in_file else "missing",
        "keyring": SAFE[type(place).__module__] if place else None,
        "provider": c.provider if c else None,
        "url": c.url if c else None,
        "model": c.model if c else None,
    }


def save(connection: Connection):
    place = safe_keyring()
    if not place:
        raise KeyringError("No encrypted keyring available")
    text = json.dumps(asdict(connection))
    place.set_password(SERVICE, USER, text)
    if place.get_password(SERVICE, USER) != text:
        raise KeyringError("The keyring didn't store the key")


def delete():
    """Removes it from the keyring and from the .env file."""
    place = safe_keyring()
    if place:
        try:
            place.delete_password(SERVICE, USER)
        except PasswordDeleteError:
            pass  # it wasn't there
    clear_file()


def move_to_keyring():
    connection = _from_file()
    if not connection:
        raise MissingKey("No hay ninguna clave en el archivo .env")
    save(connection)
    clear_file()  # only after confirming it was stored


def clear_file():
    """Empties the key in .env without touching the other lines."""
    if not FILE.exists():
        return
    text = FILE.read_text()
    new = re.sub(rf"(?m)^(\s*(?:export\s+)?(?:{'|'.join(KEY_VARIABLES)})\s*=).*$", r"\1", text)
    if new == text:
        return
    descriptor, temporary = tempfile.mkstemp(dir=FILE.parent, prefix=".env.")  # permissions 600
    with os.fdopen(descriptor, "w") as f:
        f.write(new)
    os.replace(temporary, FILE)
