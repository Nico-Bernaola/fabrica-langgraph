"""Local server of the factory.  Run it with:  uv run python -m factory"""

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

import compressor
import keys
import openrouter_login
from factory.machines import QUOTA, TYPES, build, forget
from keys import Connection, MissingKey
from model import try_out
from providers import PROVIDERS, is_local, owner_of, valid_url

WEB = Path(__file__).parent / "web"
PORT = 8123
MAX_STEPS = 12
MAX_WAITING = 200
MAX_DAYS = 20
log = logging.getLogger("uvicorn.error")
waiting: dict[str, object] = {}  # cases held until a person decides
days: dict[str, InMemoryStore] = {}  # what the cases from the same factory "day" share
lock = threading.Lock()


def memory_of(day: str) -> InMemoryStore:
    with lock:
        memory = days.pop(day, None)
        days[day] = memory if memory is not None else InMemoryStore()  # at the end: the least used one is forgotten first
        while len(days) > MAX_DAYS:
            days.pop(next(iter(days)))
        return days[day]


@asynccontextmanager
async def lifespan(_):
    try:
        threading.Thread(target=compressor.connection, args=(keys.read().url,), daemon=True).start()
    except MissingKey:
        pass
    yield
    compressor.close()


app = FastAPI(title="Factory", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

PROTECTIONS = {
    # The page can only load its own files and talk to this server.
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; "
    "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
}


@app.middleware("http")
async def protect(request: Request, call_next):
    # Another page open in your browser can't give orders to the factory.
    if request.method not in ("GET", "HEAD") and request.headers.get("origin") != f"http://{request.headers.get('host')}":
        response = JSONResponse({"detail": "Pedido rechazado: viene de otra página"}, 403)
    else:
        response = await call_next(request)
    response.headers.update(PROTECTIONS)
    return response


@app.exception_handler(RequestValidationError)
async def invalid_data(_, __):
    # FastAPI's original message repeats what was sent, and that could be the key.
    return JSONResponse({"detail": "Los datos no son válidos"}, 422)


ID = r"^[a-z_]+[0-9]{0,4}$"


class Machine(BaseModel):
    id: str = Field(pattern=ID)
    type: Literal["sorter", "finder", "person", "cashier", "writer", "filter", "trash_bin", "limiter", "info_board"]
    kind: Literal["orders", "stock", "shipments", "customers"] = "orders"  # only the Finder uses it
    quota: int = Field(QUOTA, ge=1, le=100)  # only the Limiter uses it: messages per person per day


class Belt(BaseModel):
    source: str = Field(alias="from", pattern=ID)
    output: str = Field(pattern=ID)
    target: str = Field(alias="to", pattern=ID)


class Delivery(BaseModel):
    machines: list[Machine] = Field(max_length=40)
    belts: list[Belt] = Field(max_length=80)
    day: str = Field("", max_length=40)  # cases from the same day share memory
    ticket: str = Field("", max_length=12)
    customer: str = Field("", max_length=60)  # imitates the signed-in session. In a real service the server sets it, not the browser
    message: str = Field(min_length=1, max_length=400)
    business: str = Field("", max_length=1500)
    business_included: bool = False  # levels without the Info board machine: the message already comes in with it
    rescued: bool = False  # comes in again from the Trash bin
    simulated: bool = False  # sandbox and levels without AI
    language: Literal["es", "en"] = "es"


class Decision(BaseModel):
    thread: str
    approved: bool


class NewKey(BaseModel):
    provider: Literal["openrouter", "openai", "anthropic", "google", "other"]
    url: str = Field("", max_length=300)  # only with "other"
    model: str = Field("", max_length=120)  # empty: the recommended one
    key: SecretStr = SecretStr("")  # it doesn't show in errors or logs


def key_rejected(error: Exception) -> bool:
    # Google doesn't answer 401 like the others, but an invalid request that mentions the key.
    return isinstance(error, (openai.AuthenticationError, openai.PermissionDeniedError)) or (
        isinstance(error, openai.BadRequestError) and "api key" in error.response.text.lower()
    )


def no_credit(error: Exception) -> bool:
    return isinstance(error, openai.RateLimitError) or getattr(error, "status_code", None) == 402


def explain(error: Exception) -> str:
    if isinstance(error, GraphRecursionError):
        return "El mensaje entró en un ciclo y LangGraph lo detuvo"
    if isinstance(error, MissingKey):
        return str(error)
    if key_rejected(error):
        return "Tu proveedor de IA rechazó la clave. Revísala en Ajustes"
    if no_credit(error):
        return "Alcanzaste el límite de uso o de saldo de tu proveedor de IA"
    if isinstance(error, openai.APIConnectionError):
        return "Tu proveedor de IA no respondió"
    if isinstance(error, openai.NotFoundError):
        return "Tu proveedor de IA no reconoce el modelo elegido. Cámbialo en Ajustes"
    return "La máquina falló. El detalle está en la terminal"


def run(graph, entry, thread: str):
    """One line of JSON per machine that finishes."""
    config = {"configurable": {"thread_id": thread}, "recursion_limit": MAX_STEPS}
    try:
        for step in graph.stream(entry, config, stream_mode="updates"):
            for machine, changes in step.items():
                if machine == "__interrupt__":
                    while len(waiting) >= MAX_WAITING:
                        waiting.pop(next(iter(waiting)))
                    waiting[thread] = graph
                    yield json.dumps({"type": "pause", "thread": thread}) + "\n"
                    return
                yield json.dumps({"type": "step", "machine": machine, "changes": changes}, ensure_ascii=False) + "\n"
        yield json.dumps({"type": "end"}) + "\n"
    except Exception as error:
        state = graph.get_state(config).values
        if state.get("ticket"):
            forget(graph.store, state["ticket"])
        # Key errors aren't logged in full: they may carry part of it.
        if not (isinstance(error, (GraphRecursionError, MissingKey)) or key_rejected(error)):
            log.error("A message failed: %s", type(error).__name__, exc_info=error)
        yield json.dumps({"type": "error", "message": explain(error)}, ensure_ascii=False) + "\n"


def stream_run(*args):
    return StreamingResponse(run(*args), media_type="application/x-ndjson")


@app.post("/api/send")
def send(delivery: Delivery):
    machines = {m.id: m.type for m in delivery.machines}
    belts = {(c.source, c.output): c.target for c in delivery.belts}
    for (source, output), target in belts.items():
        outputs = ("out",) if source == "entrance" else TYPES[machines[source]][1] if source in machines else ()
        if output not in outputs or (target != "truck" and target not in machines):
            raise HTTPException(422, "Hay una cinta mal conectada")
    thread = uuid.uuid4().hex
    try:
        graph = build(machines, belts, delivery.simulated, {m.id: m.kind for m in delivery.machines}, memory_of(delivery.day or thread),
                      {m.id: m.quota for m in delivery.machines}, delivery.business.strip())
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return stream_run(graph, {"ticket": delivery.ticket or thread, "day": delivery.day or thread, "customer": delivery.customer, "message": delivery.message, "rescued": delivery.rescued, "language": delivery.language, "business": delivery.business.strip() if delivery.business_included else "", "tokens": 0}, thread)


@app.post("/api/decide")
def decide(decision: Decision):
    graph = waiting.pop(decision.thread, None)
    if not graph:
        raise HTTPException(404, "Ese caso ya no está en espera")
    return stream_run(graph, Command(resume=decision.approved), decision.thread)


def check(c: Connection) -> dict:
    """Makes a minimal request to see if the key and the model work. Returns the extras it accepts."""
    try:
        return try_out(c)
    except openai.NotFoundError:
        raise HTTPException(422, "El proveedor no reconoce ese modelo. Revisa el nombre. No se guardó nada") from None
    except (openai.AuthenticationError, openai.PermissionDeniedError, openai.BadRequestError, openai.UnprocessableEntityError) as error:
        if key_rejected(error):
            raise HTTPException(422, "El proveedor rechazó la clave. No se guardó nada") from None
        raise HTTPException(422, "El proveedor no aceptó la solicitud. Es posible que el modelo no admita conversación. No se guardó nada") from None
    except openai.APIConnectionError:
        raise HTTPException(502, "No se pudo comprobar la clave: el proveedor no respondió. No se guardó nada") from None
    except Exception as error:
        if no_credit(error):
            raise HTTPException(402, "La clave es válida, pero no tiene saldo o alcanzó su límite de uso. No se guardó nada") from None
        log.error("The check failed: %s", type(error).__name__)  # no detail: it may carry the key
        raise HTTPException(502, "No se pudo comprobar la clave: respuesta inesperada del proveedor. No se guardó nada") from None


@app.get("/api/key")
def key_status():
    return keys.status() | {"recommended_models": {id_: p.model for id_, p in PROVIDERS.items()}}


@app.post("/api/key")
def save_key(new: NewKey):
    provider, key = PROVIDERS[new.provider], new.key.get_secret_value().strip()
    url = (new.url.strip() if new.provider == "other" else provider.url).rstrip("/")
    if not valid_url(url):
        raise HTTPException(422, "Dirección no válida. Debe empezar con https://")
    model = new.model.strip() or provider.model
    if not model:
        raise HTTPException(422, "Falta el nombre del modelo")
    if not keys.safe_keyring():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado. No se guardó la clave")
    if not key:
        # Changing only the model: the saved key is reused, but never for another address.
        try:
            current = keys.read()
        except MissingKey:
            current = None
        if current and (current.provider, current.url) == (new.provider, url):
            key = current.key
        elif is_local(url):
            key = "local"  # an AI on this computer asks for no key
        else:
            raise HTTPException(422, "Falta la clave de ese proveedor")
    elif not (8 <= len(key) <= 300 and key.isascii() and key.isprintable() and " " not in key):
        raise HTTPException(422, "Formato de clave no válido. Cópiala de nuevo, completa")
    elif new.provider != "other" and owner_of(key) not in (None, new.provider):
        raise HTTPException(422, "La clave pertenece a otro proveedor. Revisa cuál elegiste. No se envió a ningún lugar")
    connection = Connection(new.provider, url, model, key)
    connection = replace(connection, extras=check(connection))
    return _with_keyring(lambda: (keys.save(connection), keys.clear_file()))


@app.post("/api/key/login")
def login(request: Request):
    """Starts signing in to OpenRouter. The answer comes back to /connect."""
    if not keys.safe_keyring():
        raise HTTPException(409, "Esta computadora no tiene un llavero cifrado. No se guardó la clave")
    return {"url": openrouter_login.begin(f"http://{request.headers['host']}/connect")}


@app.get("/connect")
def connect(code: str = "", state: str = ""):
    # It goes back to the menu with one word, never with the code or the key.
    return RedirectResponse(f"/?connection={_connect(code, state)}", 303)


def _connect(code: str, state: str) -> str:
    if not code:
        return "cancelled"
    try:
        key = openrouter_login.finish(code, state)
        if not key:
            return "expired"
        provider = PROVIDERS["openrouter"]
        connection, result = Connection("openrouter", provider.url, provider.model, key), "linked"
        try:
            connection = replace(connection, extras=check(connection))
        except HTTPException as error:
            if error.status_code != 402:
                return "failure"
            result = "nocredit"  # the account is valid: it is saved and will work once it has credit
        _with_keyring(lambda: (keys.save(connection), keys.clear_file()))
        return result
    except Exception as error:
        log.error("Signing in failed: %s", type(error).__name__)  # no detail: it may carry the key
        return "failure"


@app.post("/api/key/move")
def move_key():
    return _with_keyring(keys.move_to_keyring)


@app.delete("/api/key")
def delete_key():
    return _with_keyring(keys.delete)


def _with_keyring(action):
    try:
        action()
    except MissingKey as error:
        raise HTTPException(409, str(error)) from None
    except (KeyringError, OSError):
        raise HTTPException(500, "El llavero no respondió. Comprueba que esté desbloqueado") from None
    return key_status()


@app.get("/")
def home():
    return FileResponse(WEB / "index.html")


app.mount("/web", StaticFiles(directory=WEB), name="web")


def main():
    print(f"\n  Factory ready at http://localhost:{PORT}\n")
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
