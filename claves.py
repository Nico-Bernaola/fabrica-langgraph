"""Dónde vive la clave de DeepRelay.

Lugar preferido: el llavero del sistema operativo, que la guarda cifrada y se
abre con tu sesión. El archivo .env sigue sirviendo, pero ahí queda sin cifrar.
La clave nunca se pone en variables de entorno, para que no la hereden otros programas.
"""

import os
import re
import tempfile
from pathlib import Path

import keyring
from dotenv import dotenv_values
from keyring.errors import KeyringError, PasswordDeleteError

VARIABLE = "DEEPRELAY_API_KEY"
ARCHIVO = Path(__file__).parent / ".env"
SERVICIO, USUARIO = "fabrica-langgraph", "deeprelay"
# Solo llaveros que cifran. `keyring` tiene otros que guardan en texto plano.
SEGUROS = {
    "keyring.backends.SecretService": "el llavero del sistema",
    "keyring.backends.kwallet": "KWallet",
    "keyring.backends.macOS": "el Llavero de macOS",
    "keyring.backends.Windows": "el Administrador de credenciales de Windows",
}


class FaltaClave(RuntimeError):
    pass


def opcion(nombre: str, defecto: str) -> str:
    """Lee una opción común (no secreta) del entorno o del archivo .env."""
    return os.getenv(nombre) or dotenv_values(ARCHIVO).get(nombre) or defecto


def _candidatos():
    actual = keyring.get_keyring()
    return getattr(actual, "backends", [actual])


def llavero():
    """El llavero cifrado de esta computadora, o None si no hay uno confiable."""
    # GNOME permite un llavero sin contraseña: en ese caso queda en texto plano.
    for archivo in (Path.home() / ".local/share/keyrings").glob("*.keyring"):
        try:
            if archivo.read_bytes()[:9] == b"[keyring]":
                return None
        except OSError:
            return None
    return next((b for b in _candidatos() if type(b).__module__ in SEGUROS), None)


def _del_llavero() -> str | None:
    lugar = llavero()
    try:
        return lugar.get_password(SERVICIO, USUARIO) if lugar else None
    except KeyringError:
        return None


def leer() -> str:
    clave = _del_llavero() or (dotenv_values(ARCHIVO).get(VARIABLE) or "").strip()
    if not clave:
        raise FaltaClave("Falta tu clave de DeepRelay. Cargala en Ajustes, desde el menú")
    return clave


def estado() -> dict:
    """Todo lo que la interfaz puede saber. Nunca incluye la clave."""
    lugar = llavero()
    en_llavero = bool(_del_llavero())
    en_archivo = bool((dotenv_values(ARCHIVO).get(VARIABLE) or "").strip())
    return {
        "lugar": "llavero" if en_llavero else "archivo" if en_archivo else "falta",
        "en_archivo": en_archivo,
        "llavero": SEGUROS[type(lugar).__module__] if lugar else None,
    }


def guardar(clave: str):
    lugar = llavero()
    if not lugar:
        raise KeyringError("No hay un llavero cifrado disponible")
    lugar.set_password(SERVICIO, USUARIO, clave)
    if lugar.get_password(SERVICIO, USUARIO) != clave:
        raise KeyringError("El llavero no guardó la clave")


def borrar():
    """La quita del llavero y del archivo .env."""
    lugar = llavero()
    if lugar:
        try:
            lugar.delete_password(SERVICIO, USUARIO)
        except PasswordDeleteError:
            pass  # no estaba
    limpiar_archivo()


def mover_al_llavero():
    clave = (dotenv_values(ARCHIVO).get(VARIABLE) or "").strip()
    if not clave:
        raise FaltaClave("No hay ninguna clave en el archivo .env")
    guardar(clave)
    limpiar_archivo()  # recién después de confirmar que quedó guardada


def limpiar_archivo():
    """Vacía la clave en .env sin tocar las demás líneas."""
    if not ARCHIVO.exists():
        return
    texto = ARCHIVO.read_text()
    nuevo = re.sub(rf"(?m)^(\s*(?:export\s+)?{VARIABLE}\s*=).*$", r"\1", texto)
    if nuevo == texto:
        return
    descriptor, temporal = tempfile.mkstemp(dir=ARCHIVO.parent, prefix=".env.")  # permisos 600
    with os.fdopen(descriptor, "w") as f:
        f.write(nuevo)
    os.replace(temporal, ARCHIVO)
