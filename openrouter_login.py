"""Conectar la IA iniciando sesión en OpenRouter, sin copiar ninguna clave.

Es OAuth con PKCE (https://openrouter.ai/docs/guides/overview/auth/oauth):
el navegador va a OpenRouter, la persona acepta y vuelve con un código de un solo
uso. El código no sirve sin el `verificador`, que nunca sale de este programa.
"""

import base64
import hashlib
import secrets
import time
from typing import NamedTuple
from urllib.parse import urlencode

import httpx2

AUTORIZAR = "https://openrouter.ai/auth"
CANJEAR = "https://openrouter.ai/api/v1/auth/keys"
VENCE = 600  # segundos; los códigos de OpenRouter duran lo mismo
LIMITE = 5  # dólares: tope que se propone para la clave. La persona puede cambiarlo


class Pedido(NamedTuple):
    estado: str
    verificador: str
    hasta: float


_pedido: Pedido | None = None  # uno a la vez: empezar de nuevo anula el anterior


def empezar(vuelta: str) -> str:
    """Devuelve la dirección a la que tiene que ir el navegador."""
    global _pedido
    _pedido = Pedido(secrets.token_urlsafe(32), secrets.token_urlsafe(48), time.monotonic() + VENCE)
    desafio = base64.urlsafe_b64encode(hashlib.sha256(_pedido.verificador.encode()).digest()).rstrip(b"=").decode()
    return f"{AUTORIZAR}?" + urlencode({
        "callback_url": vuelta,
        "code_challenge": desafio,
        "code_challenge_method": "S256",
        "state": _pedido.estado,
        "key_label": "Fabrica",
        "limit": LIMITE,
    })


def terminar(codigo: str, estado: str) -> str | None:
    """Cambia el código por la clave. None si esta vuelta no la pidió el juego, o venció."""
    global _pedido
    pedido = _pedido
    # Sin esto, otra página podría conectar el juego a una cuenta ajena.
    if not pedido or not secrets.compare_digest(pedido.estado.encode(), estado.encode()):
        return None
    _pedido = None
    if time.monotonic() > pedido.hasta:
        return None
    r = httpx2.post(
        CANJEAR,
        json={"code": codigo, "code_verifier": pedido.verificador, "code_challenge_method": "S256"},
        timeout=20,
    )
    r.raise_for_status()
    return r.json()["key"]
