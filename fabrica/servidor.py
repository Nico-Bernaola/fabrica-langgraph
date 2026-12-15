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
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.errors import GraphRecursionError
from keyring.errors import KeyringError
from langgraph.store.memory import InMemoryStore
from langgraph.types import Command
from pydantic import BaseModel, Field, SecretStr
from starlette.middleware.trustedhost import TrustedHostMiddleware

import claves
import compresor
import entrada_openrouter
from claves import Conexion, FaltaClave
from fabrica.maquinas import CUPO, TIPOS, construir, olvidar
from modelo import probar
from proveedores import PROVEEDORES, duenio_de, es_local, url_valida

WEB = Path(__file__).parent / "web"
PUERTO = 8123
LIMITE_PASOS = 12
MAX_ESPERANDO = 200
MAX_DIAS = 20
registro = logging.getLogger("uvicorn.error")
esperando: dict[str, object] = {}  # casos frenados hasta que una persona decida
dias: dict[str, InMemoryStore] = {}  # lo que comparten los casos de un mismo «día» de la fábrica
candado = threading.Lock()


def memoria_de(dia: str) -> InMemoryStore:
    with candado:
        memoria = dias.pop(dia, None)
        dias[dia] = memoria if memoria is not None else InMemoryStore()  # al final: se olvida primero el menos usado
        while len(dias) > MAX_DIAS:
            dias.pop(next(iter(dias)))
        return dias[dia]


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
    tipo: Literal["clasificador", "buscador", "persona", "caja", "redactor", "filtro", "papelera", "limite", "informacion"]
    clase: Literal["pedidos", "stock", "envios", "clientes"] = "pedidos"  # solo la usa el Buscador
    cupo: int = Field(CUPO, ge=1, le=100)  # solo lo usa el Límite: mensajes por persona y por día


class Cinta(BaseModel):
    desde: str = Id
    puerto: str = Id
    hasta: str = Id


class Envio(BaseModel):
    maquinas: list[Maquina] = Field(max_length=40)
    cintas: list[Cinta] = Field(max_length=80)
    dia: str = Field("", max_length=40)  # los casos del mismo día comparten memoria
    ticket: str = Field("", max_length=12)
    cliente: str = Field("", max_length=60)  # imita la sesión iniciada. En un servicio real lo pone el servidor, no el navegador
    mensaje: str = Field(min_length=1, max_length=400)
    negocio: str = Field("", max_length=1500)
    negocio_incluido: bool = False  # niveles sin la máquina Información: el mensaje ya entra con ella
    rescatado: bool = False  # vuelve a entrar desde la Papelera
    simulado: bool = False  # sandbox y niveles sin IA
    idioma: Literal["es", "en"] = "es"


class Decision(BaseModel):
    hilo: str
    aprobado: bool


class ClaveNueva(BaseModel):
    proveedor: Literal["openrouter", "openai", "anthropic", "google", "otro"]
    url: str = Field("", max_length=300)  # solo con "otro"
    modelo: str = Field("", max_length=120)  # vacío: el recomendado
    clave: SecretStr = SecretStr("")  # no aparece en errores ni registros


def clave_rechazada(error: Exception) -> bool:
    # Google no contesta 401 como los demás, sino un pedido inválido que habla de la clave.
    return isinstance(error, (openai.AuthenticationError, openai.PermissionDeniedError)) or (
        isinstance(error, openai.BadRequestError) and "api key" in error.response.text.lower()
    )


def sin_saldo(error: Exception) -> bool:
    return isinstance(error, openai.RateLimitError) or getattr(error, "status_code", None) == 402


def explicar(error: Exception) -> str:
    if isinstance(error, GraphRecursionError):
        return "El mensaje entró en un ciclo y LangGraph lo detuvo"
    if isinstance(error, FaltaClave):
        return str(error)
    if clave_rechazada(error):
        return "Tu proveedor de IA rechazó la clave. Revísala en Ajustes"
    if sin_saldo(error):
        return "Alcanzaste el límite de uso o de saldo de tu proveedor de IA"
    if isinstance(error, openai.APIConnectionError):
        return "Tu proveedor de IA no respondió"
    if isinstance(error, openai.NotFoundError):
        return "Tu proveedor de IA no reconoce el modelo elegido. Cámbialo en Ajustes"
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
        estado = grafo.get_state(config).values
        if estado.get("ticket"):
            olvidar(grafo.store, estado["ticket"])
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
    hilo = uuid.uuid4().hex
    try:
        grafo = construir(maquinas, cintas, envio.simulado, {m.id: m.clase for m in envio.maquinas}, memoria_de(envio.dia or hilo),
                          {m.id: m.cupo for m in envio.maquinas}, envio.negocio.strip())
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return transmitir(grafo, {"ticket": envio.ticket or hilo, "dia": envio.dia or hilo, "cliente": envio.cliente, "mensaje": envio.mensaje, "rescatado": envio.rescatado, "idioma": envio.idioma, "negocio": envio.negocio.strip() if envio.negocio_incluido else "", "tokens": 0}, hilo)


@app.post("/api/decidir")
def decidir(decision: Decision):
    grafo = esperando.pop(decision.hilo, None)
    if not grafo:
        raise HTTPException(404, "Ese caso ya no está en espera")
    return transmitir(grafo, Command(resume=decision.aprobado), decision.hilo)


def comprobar(c: Conexion) -> dict:
    """Hace un pedido mínimo para ver si la clave y el modelo sirven. Devuelve los extras que acepta."""
    try:
        return probar(c)
    except openai.NotFoundError:
        raise HTTPException(422, "El proveedor no reconoce ese modelo. Revisa el nombre. No se guardó nada") from None
    except (openai.AuthenticationError, openai.PermissionDeniedError, openai.BadRequestError, openai.UnprocessableEntityError) as error:
        if clave_rechazada(error):
            raise HTTPException(422, "El proveedor rechazó la clave. No se guardó nada") from None
        raise HTTPException(422, "El proveedor no aceptó la solicitud. Es posible que el modelo no admita conversación. No se guardó nada") from None
    except openai.APIConnectionError:
        raise HTTPException(502, "No se pudo comprobar la clave: el proveedor no respondió. No se guardó nada") from None
    except Exception as error:
        if sin_saldo(error):
            raise HTTPException(402, "La clave es válida, pero no tiene saldo o alcanzó su límite de uso. No se guardó nada") from None
        registro.error("Falló la comprobación: %s", type(error).__name__)  # sin detalle: puede traer la clave
        raise HTTPException(502, "No se pudo comprobar la clave: respuesta inesperada del proveedor. No se guardó nada") from None


@app.get("/api/clave")
def ver_estado_clave():
    return claves.estado() | {"recomendados": {id_: p.modelo for id_, p in PROVEEDORES.items()}}


@app.post("/api/clave")
def guardar_clave(nueva: ClaveNueva):
    proveedor, clave = PROVEEDORES[nueva.proveedor], nueva.clave.get_secret_value().strip()
    url = (nueva.url.strip() if nueva.proveedor == "otro" else proveedor.url).rstrip("/")
    if not url_valida(url):
        raise HTTPException(422, "Dirección no válida. Debe empezar con https://")
    modelo = nueva.modelo.strip() or proveedor.modelo
    if not modelo:
        raise HTTPException(422, "Falta el nombre del modelo")
    if not claves.llavero():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado. No se guardó la clave")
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
        raise HTTPException(422, "Formato de clave no válido. Cópiala de nuevo, completa")
    elif nueva.proveedor != "otro" and duenio_de(clave) not in (None, nueva.proveedor):
        raise HTTPException(422, "La clave pertenece a otro proveedor. Revisa cuál elegiste. No se envió a ningún lugar")
    conexion = Conexion(nueva.proveedor, url, modelo, clave)
    conexion = replace(conexion, extras=comprobar(conexion))
    return _con_llavero(lambda: (claves.guardar(conexion), claves.limpiar_archivo()))


@app.post("/api/clave/entrar")
def entrar(pedido: Request):
    """Empieza el inicio de sesión en OpenRouter. La respuesta vuelve a /conectar."""
    if not claves.llavero():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado. No se guardó la clave")
    return {"url": entrada_openrouter.empezar(f"http://{pedido.headers['host']}/conectar")}


@app.get("/conectar")
def conectar(code: str = "", state: str = ""):
    # Se vuelve al menú con una palabra, nunca con el código ni con la clave.
    return RedirectResponse(f"/?conexion={_conectar(code, state)}", 303)


def _conectar(codigo: str, estado: str) -> str:
    if not codigo:
        return "cancelada"
    try:
        clave = entrada_openrouter.terminar(codigo, estado)
        if not clave:
            return "vencida"
        proveedor = PROVEEDORES["openrouter"]
        conexion, resultado = Conexion("openrouter", proveedor.url, proveedor.modelo, clave), "lista"
        try:
            conexion = replace(conexion, extras=comprobar(conexion))
        except HTTPException as error:
            if error.status_code != 402:
                return "fallo"
            resultado = "sinsaldo"  # la cuenta es válida: se guarda y anda cuando cargue saldo
        _con_llavero(lambda: (claves.guardar(conexion), claves.limpiar_archivo()))
        return resultado
    except Exception as error:
        registro.error("Falló el inicio de sesión: %s", type(error).__name__)  # sin detalle: puede traer la clave
        return "fallo"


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
        raise HTTPException(500, "El llavero no respondió. Comprueba que esté desbloqueado") from None
    return ver_estado_clave()


@app.get("/")
def inicio():
    return FileResponse(WEB / "index.html")


app.mount("/web", StaticFiles(directory=WEB), name="web")


def main():
    print(f"\n  Fábrica lista en http://localhost:{PUERTO}\n")
    uvicorn.run(app, host="127.0.0.1", port=PUERTO, log_level="warning")
