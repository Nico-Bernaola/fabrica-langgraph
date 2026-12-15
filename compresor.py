"""Pasa las llamadas a la IA por Headroom, que comprime el contexto.

`headroom wrap` solo envuelve programas conocidos (Claude Code, Codex...).
Para código propio se usa `headroom proxy`, que es lo que arranca este archivo.
Para apagarlo: USAR_HEADROOM=no en el archivo .env

Se conecta por un socket dentro de una carpeta privada y no por un puerto: así
ningún otro programa puede hacerse pasar por Headroom y quedarse con la clave.

Headroom solo sabe armar direcciones terminadas en /v1. La de Google no termina
así, de modo que con Google se habla directo. Con una IA local también.
"""

import atexit
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx2

from claves import VARIABLE, opcion
from proveedores import es_local

ESPERA = 60

_candado = threading.Lock()
_proceso: subprocess.Popen | None = None
_cliente: httpx2.Client | None = None
_carpeta: str | None = None
_destino = ""  # a qué proveedor apunta el Headroom que está corriendo
_fallo = False


def _avisar(texto: str):
    print(f"[headroom] {texto}", file=sys.stderr)


def conexion(directo: str) -> tuple[str, httpx2.Client | None]:
    """Dirección y cliente que tiene que usar el modelo. Arranca Headroom si hace falta."""
    global _proceso, _cliente, _carpeta, _destino, _fallo
    if opcion("USAR_HEADROOM", "si").lower() in ("no", "0", "false") or not directo.endswith("/v1") or es_local(directo):
        return directo, None
    with _candado:
        if _destino == directo and _cliente and _proceso and _proceso.poll() is None:
            return "http://localhost/v1", _cliente
        if _fallo:
            return directo, None
        _limpiar()
        programa = shutil.which("headroom")
        if not programa:
            _fallo = True
            _avisar("no está instalado; sigo directo con el proveedor")
            return directo, None

        _avisar("arrancando, tarda unos 15 segundos...")
        _carpeta = tempfile.mkdtemp(prefix="fabrica-")  # solo tu usuario puede entrar
        enchufe = str(Path(_carpeta) / "headroom.sock")
        entorno = {k: v for k, v in os.environ.items() if k != VARIABLE}
        entorno["HEADROOM_BEACON"] = "off"  # no enviar estadísticas de uso
        _proceso = subprocess.Popen(
            [
                programa, "proxy",
                "--uds", enchufe,
                "--openai-api-url", directo,
                "--provider-name", "IA",
                "--mode", "cache",
                "--no-ccr",  # no inyectar herramientas que nuestros agentes no conocen
                "--no-cache",  # no repetir respuestas guardadas entre conversaciones
                "--no-subscription-tracking",
            ],
            env=entorno,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        cliente = httpx2.Client(transport=httpx2.HTTPTransport(uds=enchufe), timeout=30)
        limite = time.monotonic() + ESPERA
        while time.monotonic() < limite and _proceso.poll() is None:
            try:
                if cliente.get("http://localhost/livez").is_success:
                    _cliente, _destino = cliente, directo
                    _avisar("listo")
                    return "http://localhost/v1", _cliente
            except httpx2.HTTPError:
                pass
            time.sleep(0.5)
        cliente.close()
        _fallo = True
        _limpiar()
        _avisar("no arrancó; sigo directo con el proveedor")
        return directo, None


def _limpiar():
    global _proceso, _cliente, _carpeta
    if _cliente:
        _cliente.close()
    if _proceso and _proceso.poll() is None:
        _proceso.terminate()
        try:
            _proceso.wait(10)
        except subprocess.TimeoutExpired:
            _proceso.kill()
    if _carpeta:
        shutil.rmtree(_carpeta, ignore_errors=True)
    _proceso = _cliente = _carpeta = None


atexit.register(_limpiar)
cerrar = _limpiar
