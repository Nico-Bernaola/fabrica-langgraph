"""Servidor local de la fábrica.  Correr con:  uv run python -m fabrica"""

import json
import logging
import threading
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import httpx2
import openai
import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.errors import GraphRecursionError
from keyring.errors import KeyringError
from langgraph.types import Command
from pydantic import BaseModel, Field, SecretStr
from starlette.middleware.trustedhost import TrustedHostMiddleware

import claves
import compresor
from fabrica.maquinas import TIPOS, construir
from claves import FaltaClave

WEB = Path(__file__).parent / "web"
PUERTO = 8123
LIMITE_PASOS = 12
MAX_ESPERANDO = 200
registro = logging.getLogger("uvicorn.error")
esperando: dict[str, object] = {}  # casos frenados hasta que una persona decida


@asynccontextmanager
async def ciclo_de_vida(_):
    if claves.estado()["lugar"] != "falta":
        threading.Thread(target=compresor.conexion, daemon=True).start()
    yield
    compresor.cerrar()


app = FastAPI(title="Fábrica", lifespan=ciclo_de_vida, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

PROTECCIONES = {
    # La página solo puede cargar archivos propios y hablar con este servidor.
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; "
    "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
}


@app.middleware("http")
async def proteger(pedido: Request, seguir):
    # Otra página abierta en tu navegador no puede darle órdenes a la fábrica.
    if pedido.method not in ("GET", "HEAD") and pedido.headers.get("origin") != f"http://{pedido.headers.get('host')}":
        respuesta = JSONResponse({"detail": "Pedido rechazado: viene de otra página"}, 403)
    else:
        respuesta = await seguir(pedido)
    respuesta.headers.update(PROTECCIONES)
    return respuesta


@app.exception_handler(RequestValidationError)
async def datos_invalidos(_, __):
    # El mensaje original de FastAPI repite lo que se envió, y eso podría ser la clave.
    return JSONResponse({"detail": "Los datos no son válidos"}, 422)


Id = Field(pattern=r"^[a-z]+[0-9]{0,4}$")


class Maquina(BaseModel):
    id: str = Id
    tipo: Literal["clasificador", "buscador", "persona", "caja", "redactor"]


class Cinta(BaseModel):
    desde: str = Id
    puerto: str = Id
    hasta: str = Id


class Envio(BaseModel):
    maquinas: list[Maquina] = Field(max_length=40)
    cintas: list[Cinta] = Field(max_length=80)
    mensaje: str = Field(min_length=1, max_length=400)
    simulado: bool = False  # sandbox y niveles sin IA


class Decision(BaseModel):
    hilo: str
    aprobado: bool


class ClaveNueva(BaseModel):
    clave: SecretStr  # no aparece en errores ni registros


def explicar(error: Exception) -> str:
    if isinstance(error, GraphRecursionError):
        return "Quedó dando vueltas en círculo hasta que LangGraph lo frenó"
    if isinstance(error, FaltaClave):
        return str(error)
    if isinstance(error, (openai.AuthenticationError, openai.PermissionDeniedError)):
        return "DeepRelay rechazó tu clave. Revisala en Ajustes"
    if isinstance(error, openai.RateLimitError):
        return "DeepRelay dice que se alcanzó un límite de uso o de saldo"
    if isinstance(error, openai.APIConnectionError):
        return "DeepRelay no contestó"
    return "La máquina falló. El detalle está en la terminal"


def correr(grafo, entrada, hilo: str):
    """Una línea de JSON por cada máquina que termina."""
    config = {"configurable": {"thread_id": hilo}, "recursion_limit": LIMITE_PASOS}
    try:
        for paso in grafo.stream(entrada, config, stream_mode="updates"):
            for maquina, cambios in paso.items():
                if maquina == "__interrupt__":
                    while len(esperando) >= MAX_ESPERANDO:
                        esperando.pop(next(iter(esperando)))
                    esperando[hilo] = grafo
                    yield json.dumps({"tipo": "pausa", "hilo": hilo}) + "\n"
                    return
                yield json.dumps({"tipo": "sale", "maquina": maquina, "cambios": cambios}, ensure_ascii=False) + "\n"
        yield json.dumps({"tipo": "fin"}) + "\n"
    except Exception as error:
        # Los errores de clave no se registran enteros: pueden traer parte de ella.
        if not isinstance(error, (GraphRecursionError, FaltaClave, openai.AuthenticationError, openai.PermissionDeniedError)):
            registro.error("Falló un mensaje: %s", type(error).__name__, exc_info=error)
        yield json.dumps({"tipo": "error", "mensaje": explicar(error)}, ensure_ascii=False) + "\n"


def transmitir(*args):
    return StreamingResponse(correr(*args), media_type="application/x-ndjson")


@app.post("/api/enviar")
def enviar(envio: Envio):
    maquinas = {m.id: m.tipo for m in envio.maquinas}
    cintas = {(c.desde, c.puerto): c.hasta for c in envio.cintas}
    for (desde, puerto), hasta in cintas.items():
        puertos = ("sale",) if desde == "entrada" else TIPOS[maquinas[desde]][1] if desde in maquinas else ()
        if puerto not in puertos or (hasta != "salida" and hasta not in maquinas):
            raise HTTPException(422, "Hay una cinta mal conectada")
    try:
        grafo = construir(maquinas, cintas, envio.simulado)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return transmitir(grafo, {"mensaje": envio.mensaje, "gasto": 0.0}, uuid.uuid4().hex)


@app.post("/api/decidir")
def decidir(decision: Decision):
    grafo = esperando.pop(decision.hilo, None)
    if not grafo:
        raise HTTPException(404, "Ese caso ya no está esperando")
    return transmitir(grafo, Command(resume=decision.aprobado), decision.hilo)


def comprobar(clave: str) -> None:
    """Le pregunta a DeepRelay si la clave sirve, con el pedido más chico posible."""
    try:
        r = httpx2.post(
            f"{compresor.DIRECTO}/chat/completions",
            headers={"Authorization": f"Bearer {clave}"},
            json={
                "model": claves.opcion("DEEPRELAY_MODEL", "deeprelay/deepseek-v4.1-flash"),
                "messages": [{"role": "user", "content": "ok"}],
                "max_tokens": 1,
            },
            timeout=20,
        )
    except httpx2.HTTPError:
        raise HTTPException(502, "No pude comprobarla: DeepRelay no contestó. No guardé nada") from None
    if r.status_code in (401, 403):
        raise HTTPException(422, "DeepRelay rechazó esa clave. No guardé nada")
    if r.status_code >= 500:
        raise HTTPException(502, "No pude comprobarla: DeepRelay tiene un problema. No guardé nada")


@app.get("/api/clave")
def ver_estado_clave():
    return claves.estado()


@app.post("/api/clave")
def guardar_clave(nueva: ClaveNueva):
    clave = nueva.clave.get_secret_value().strip()
    if not (16 <= len(clave) <= 300 and clave.isascii() and clave.isprintable() and " " not in clave):
        raise HTTPException(422, "Eso no parece una clave. Copiala de nuevo, entera")
    if not claves.llavero():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado, así que no la guardo")
    comprobar(clave)
    return _con_llavero(lambda: (claves.guardar(clave), claves.limpiar_archivo()))


@app.post("/api/clave/mover")
def mover_clave():
    return _con_llavero(claves.mover_al_llavero)


@app.delete("/api/clave")
def borrar_clave():
    return _con_llavero(claves.borrar)


def _con_llavero(accion):
    try:
        accion()
    except FaltaClave as error:
        raise HTTPException(409, str(error)) from None
    except (KeyringError, OSError):
        raise HTTPException(500, "El llavero no respondió. Fijate que esté desbloqueado") from None
    return claves.estado()


@app.get("/")
def inicio():
    return FileResponse(WEB / "index.html")


app.mount("/web", StaticFiles(directory=WEB), name="web")


def main():
    print(f"\n  Fábrica lista en http://localhost:{PUERTO}\n")
    uvicorn.run(app, host="127.0.0.1", port=PUERTO, log_level="warning")
