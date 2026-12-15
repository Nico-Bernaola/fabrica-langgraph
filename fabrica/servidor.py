"""Servidor local de la fábrica.  Correr con:  uv run python -m fabrica"""

import json
import logging
import threading
import uuid
from contextlib import asynccontextmanager
from dataclasses import replace
from pathlib import Path
from typing import Literal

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
from claves import Conexion, FaltaClave
from fabrica.maquinas import TIPOS, construir
from modelo import probar
from proveedores import PROVEEDORES, duenio_de, es_local, url_valida

WEB = Path(__file__).parent / "web"
PUERTO = 8123
LIMITE_PASOS = 12
MAX_ESPERANDO = 200
registro = logging.getLogger("uvicorn.error")
esperando: dict[str, object] = {}  # casos frenados hasta que una persona decida


@asynccontextmanager
async def ciclo_de_vida(_):
    try:
        threading.Thread(target=compresor.conexion, args=(claves.leer().url,), daemon=True).start()
    except FaltaClave:
        pass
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
    idioma: Literal["es", "en"] = "es"


class Decision(BaseModel):
    hilo: str
    aprobado: bool


class ClaveNueva(BaseModel):
    proveedor: Literal["openai", "anthropic", "google", "otro"]
    url: str = Field("", max_length=300)  # solo con "otro"
    modelo: str = Field("", max_length=120)  # vacío: el recomendado
    clave: SecretStr = SecretStr("")  # no aparece en errores ni registros


def clave_rechazada(error: Exception) -> bool:
    # Google no contesta 401 como los demás, sino un pedido inválido que habla de la clave.
    return isinstance(error, (openai.AuthenticationError, openai.PermissionDeniedError)) or (
        isinstance(error, openai.BadRequestError) and "api key" in error.response.text.lower()
    )


def explicar(error: Exception) -> str:
    if isinstance(error, GraphRecursionError):
        return "Quedó dando vueltas en círculo hasta que LangGraph lo frenó"
    if isinstance(error, FaltaClave):
        return str(error)
    if clave_rechazada(error):
        return "Tu proveedor de IA rechazó la clave. Revisala en Ajustes"
    if isinstance(error, openai.RateLimitError):
        return "Tu proveedor de IA dice que llegaste a un límite de uso o de saldo"
    if isinstance(error, openai.APIConnectionError):
        return "Tu proveedor de IA no contestó"
    if isinstance(error, openai.NotFoundError):
        return "Tu proveedor de IA no conoce el modelo elegido. Cambialo en Ajustes"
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
        if not (isinstance(error, (GraphRecursionError, FaltaClave)) or clave_rechazada(error)):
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
    return transmitir(grafo, {"mensaje": envio.mensaje, "idioma": envio.idioma, "tokens": 0}, uuid.uuid4().hex)


@app.post("/api/decidir")
def decidir(decision: Decision):
    grafo = esperando.pop(decision.hilo, None)
    if not grafo:
        raise HTTPException(404, "Ese caso ya no está esperando")
    return transmitir(grafo, Command(resume=decision.aprobado), decision.hilo)


def comprobar(c: Conexion) -> dict:
    """Hace un pedido mínimo para ver si la clave y el modelo sirven. Devuelve los extras que acepta."""
    try:
        return probar(c)
    except openai.NotFoundError:
        raise HTTPException(422, "El proveedor no conoce ese modelo. Revisá el nombre. No guardé nada") from None
    except openai.RateLimitError:
        raise HTTPException(422, "La clave existe, pero no tiene saldo o llegó a su límite de uso. No guardé nada") from None
    except (openai.AuthenticationError, openai.PermissionDeniedError, openai.BadRequestError, openai.UnprocessableEntityError) as error:
        if clave_rechazada(error):
            raise HTTPException(422, "El proveedor rechazó esa clave. No guardé nada") from None
        raise HTTPException(422, "El proveedor no aceptó el pedido. Puede que ese modelo no sirva para conversar. No guardé nada") from None
    except openai.APIConnectionError:
        raise HTTPException(502, "No pude comprobarla: el proveedor no contestó. No guardé nada") from None
    except Exception as error:
        registro.error("Falló la comprobación: %s", type(error).__name__)  # sin detalle: puede traer la clave
        raise HTTPException(502, "No pude comprobarla: el proveedor contestó algo raro. No guardé nada") from None


@app.get("/api/clave")
def ver_estado_clave():
    return claves.estado() | {"recomendados": {id_: p.modelo for id_, p in PROVEEDORES.items()}}


@app.post("/api/clave")
def guardar_clave(nueva: ClaveNueva):
    proveedor, clave = PROVEEDORES[nueva.proveedor], nueva.clave.get_secret_value().strip()
    url = (nueva.url.strip() if nueva.proveedor == "otro" else proveedor.url).rstrip("/")
    if not url_valida(url):
        raise HTTPException(422, "Esa dirección no sirve. Tiene que empezar con https://")
    modelo = nueva.modelo.strip() or proveedor.modelo
    if not modelo:
        raise HTTPException(422, "Falta el nombre del modelo")
    if not claves.llavero():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado, así que no la guardo")
    if not clave:
        # Cambiar solo el modelo: la clave guardada se reutiliza, pero nunca para otra dirección.
        try:
            actual = claves.leer()
        except FaltaClave:
            actual = None
        if actual and (actual.proveedor, actual.url) == (nueva.proveedor, url):
            clave = actual.clave
        elif es_local(url):
            clave = "local"  # una IA en esta computadora no pide clave
        else:
            raise HTTPException(422, "Falta la clave de ese proveedor")
    elif not (8 <= len(clave) <= 300 and clave.isascii() and clave.isprintable() and " " not in clave):
        raise HTTPException(422, "Eso no parece una clave. Copiala de nuevo, entera")
    elif nueva.proveedor != "otro" and duenio_de(clave) not in (None, nueva.proveedor):
        raise HTTPException(422, "Esa clave es de otro proveedor. Fijate cuál elegiste. No la mandé a ningún lado")
    conexion = Conexion(nueva.proveedor, url, modelo, clave)
    conexion = replace(conexion, extras=comprobar(conexion))
    return _con_llavero(lambda: (claves.guardar(conexion), claves.limpiar_archivo()))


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
    return ver_estado_clave()


@app.get("/")
def inicio():
    return FileResponse(WEB / "index.html")


app.mount("/web", StaticFiles(directory=WEB), name="web")


def main():
    print(f"\n  Fábrica lista en http://localhost:{PUERTO}\n")
    uvicorn.run(app, host="127.0.0.1", port=PUERTO, log_level="warning")
