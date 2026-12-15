"""Los proveedores de IA que el juego conoce.

Todos se usan con el mismo formato de pedido, el de OpenAI, que Anthropic y Google
también aceptan. "otro" sirve para cualquier servicio compatible, o para una IA
que corra en tu computadora (Ollama, LM Studio).
"""

from typing import NamedTuple
from urllib.parse import urlsplit


class Proveedor(NamedTuple):
    nombre: str
    url: str
    modelo: str  # el recomendado: el más chico y barato
    # Formas de pedirle que no razone, en orden. Al guardar la clave se prueba cuál acepta.
    sin_razonar: tuple[dict, ...]
    claves: tuple[str, ...] = ()  # cómo empiezan sus claves, si es inconfundible


_ESFUERZOS = tuple({"reasoning_effort": e} for e in ("none", "minimal", "low"))

PROVEEDORES = {
    # Una sola cuenta para modelos de muchas empresas. Es el único que permite conectar iniciando sesión.
    "openrouter": Proveedor("OpenRouter", "https://openrouter.ai/api/v1", "openai/gpt-6-luna", _ESFUERZOS, ("sk-or-",)),
    "openai": Proveedor("OpenAI", "https://api.openai.com/v1", "gpt-6-luna", _ESFUERZOS),
    "anthropic": Proveedor("Anthropic", "https://api.anthropic.com/v1", "claude-haiku-5-5",
                           ({"extra_body": {"thinking": {"type": "disabled"}}},), ("sk-ant-",)),
    "google": Proveedor("Google", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash-lite",
                        _ESFUERZOS, ("AIza",)),
    "otro": Proveedor("Otro", "", "", _ESFUERZOS[:1]),
}


def es_local(url: str) -> bool:
    return urlsplit(url).hostname in ("localhost", "127.0.0.1", "::1")


def url_valida(url: str) -> bool:
    """La clave solo viaja cifrada (https), salvo que la IA esté en esta misma computadora."""
    try:
        partes = urlsplit(url)
        partes.port  # falla si el puerto no es un número
    except ValueError:
        return False
    return bool(
        partes.hostname and url.isascii() and url.isprintable() and " " not in url
        and not (partes.username or partes.password or partes.query or partes.fragment)
        and (partes.scheme == "https" or (partes.scheme == "http" and es_local(url)))
    )


def duenio_de(clave: str) -> str | None:
    """De qué proveedor es una clave, si se nota por cómo empieza."""
    return next((id_ for id_, p in PROVEEDORES.items() if p.claves and clave.startswith(p.claves)), None)
