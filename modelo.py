"""El modelo de IA que usan las máquinas, sea del proveedor que sea."""

import openai
from langchain_openai import ChatOpenAI
from langchain_openai.chat_models.base import BaseChatOpenAI

import claves
import compresor
from claves import Conexion, FaltaClave  # noqa: F401  (lo usan los demás archivos)
from proveedores import PROVEEDORES

# Lugar para que piense un modelo que no acepta responder sin razonar. Esos tokens también se cobran.
MARGEN = 2000


def _armar(c: Conexion, extras: dict, max_tokens: int, url: str, cliente=None, **opciones) -> BaseChatOpenAI:
    razona = extras.get("reasoning_effort") != "none" and "extra_body" not in extras
    # OpenAI pide el tope con un nombre nuevo (max_completion_tokens); el viejo lo entienden todos los demás.
    clase = ChatOpenAI if c.proveedor == "openai" else BaseChatOpenAI
    return clase(
        model=c.modelo,
        base_url=url,
        http_client=cliente,
        api_key=c.clave,
        max_tokens=max_tokens + (MARGEN if razona else 0),  # techo de gasto por respuesta
        use_responses_api=False,
        **{"timeout": 30, "max_retries": 2, "stream_usage": True, **opciones},
        **extras,
    )


def crear_modelo(max_tokens: int = 600) -> BaseChatOpenAI:
    c = claves.leer()
    # Una clave puesta a mano en .env no pasó por probar(): se supone la primera forma.
    extras = c.extras if c.extras is not None else PROVEEDORES[c.proveedor].sin_razonar[0]
    url, cliente = compresor.conexion(c.url)
    return _armar(c, extras, max_tokens, url, cliente)


def probar(c: Conexion) -> dict:
    """Hace un pedido mínimo, directo al proveedor, y devuelve los extras que acepta.

    Deja pasar los errores de openai: quien llama decide qué decir.
    """
    intentos = [*PROVEEDORES[c.proveedor].sin_razonar, {}]
    for extras in intentos:
        try:
            _armar(c, extras, 16, c.url, timeout=25, max_retries=0).invoke("ok")
            return extras
        except (openai.BadRequestError, openai.UnprocessableEntityError):
            if extras == intentos[-1]:
                raise
    raise AssertionError("no se llega acá")
