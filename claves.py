"""Dónde vive la conexión con la IA: proveedor, dirección, modelo y clave.

Lugar preferido: el llavero del sistema operativo, que la guarda cifrada y se
abre con tu sesión. El archivo .env sigue sirviendo, pero ahí queda sin cifrar.
La clave nunca se pone en variables de entorno, para que no la hereden otros programas.

Va todo junto en una sola entrada del llavero: así nadie puede cambiar la
dirección por otro lado y hacer que la clave viaje a un servidor ajeno.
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

from proveedores import PROVEEDORES, url_valida

VARIABLE = "IA_CLAVE"
ARCHIVO = Path(__file__).parent / ".env"
SERVICIO, USUARIO = "fabrica-langgraph", "ia"
# Solo llaveros que cifran. `keyring` tiene otros que guardan en texto plano.
SEGUROS = {
    "keyring.backends.SecretService": "el llavero del sistema",
    "keyring.backends.kwallet": "KWallet",
    "keyring.backends.macOS": "el Llavero de macOS",
    "keyring.backends.Windows": "el Administrador de credenciales de Windows",
}


class FaltaClave(RuntimeError):
    pass


@dataclass(frozen=True)
class Conexion:
    proveedor: str
    url: str
    modelo: str
    clave: str = field(repr=False)  # que no aparezca si alguien la imprime
    # Qué mandarle para que no razone. None: todavía no se probó.
    extras: dict | None = None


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


def _del_llavero() -> Conexion | None:
    lugar = llavero()
    try:
        guardado = lugar.get_password(SERVICIO, USUARIO) if lugar else None
        return Conexion(**json.loads(guardado)) if guardado else None
    except (KeyringError, ValueError, TypeError):
        return None


def _del_archivo() -> Conexion | None:
    # Se lee solo del archivo, no del entorno: la dirección decide a dónde viaja la clave.
    datos = dotenv_values(ARCHIVO)
    leer_ = lambda nombre: (datos.get(nombre) or "").strip()  # noqa: E731
    if not leer_(VARIABLE):
        return None
    id_ = leer_("IA_PROVEEDOR").lower() or "openai"
    proveedor = PROVEEDORES.get(id_)
    if not proveedor:
        return None
    url = (leer_("IA_URL") if id_ == "otro" else proveedor.url).rstrip("/")
    modelo = leer_("IA_MODELO") or proveedor.modelo
    return Conexion(id_, url, modelo, leer_(VARIABLE)) if modelo and url_valida(url) else None


def leer() -> Conexion:
    conexion = _del_llavero() or _del_archivo()
    if not conexion:
        raise FaltaClave("No hay ninguna IA conectada. Conéctala en Ajustes, desde el menú")
    return conexion


def estado() -> dict:
    """Todo lo que la interfaz puede saber. Nunca incluye la clave."""
    lugar = llavero()
    en_llavero, en_archivo = _del_llavero(), _del_archivo()
    c = en_llavero or en_archivo
    return {
        "lugar": "llavero" if en_llavero else "archivo" if en_archivo else "falta",
        "llavero": SEGUROS[type(lugar).__module__] if lugar else None,
        "proveedor": c.proveedor if c else None,
        "url": c.url if c else None,
        "modelo": c.modelo if c else None,
    }


def guardar(conexion: Conexion):
    lugar = llavero()
    if not lugar:
        raise KeyringError("No hay un llavero cifrado disponible")
    texto = json.dumps(asdict(conexion))
    lugar.set_password(SERVICIO, USUARIO, texto)
    if lugar.get_password(SERVICIO, USUARIO) != texto:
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
    conexion = _del_archivo()
    if not conexion:
        raise FaltaClave("No hay ninguna clave en el archivo .env")
    guardar(conexion)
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
