"""Conexión con DeepRelay. La clave sale del llavero del sistema (ver claves.py)."""

from langchain_openai import ChatOpenAI

import claves
from claves import FaltaClave  # noqa: F401  (lo usan los demás archivos)
from compresor import conexion


def crear_modelo(max_tokens: int = 600) -> ChatOpenAI:
    clave = claves.leer()
    direccion, cliente = conexion()  # DeepRelay a través de Headroom
    return ChatOpenAI(
        model=claves.opcion("DEEPRELAY_MODEL", "deeprelay/deepseek-v4.1-flash"),
        base_url=direccion,
        http_client=cliente,
        api_key=clave,
        timeout=30,
        max_retries=2,
        max_tokens=max_tokens,  # techo de gasto por respuesta
        reasoning_effort="none",  # el razonamiento interno también se cobra
        stream_usage=True,  # informa los tokens usados también en streaming
    )
