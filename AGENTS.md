# Guía para retomar el proyecto

Para cualquier persona o modelo que siga este trabajo. El [README](README.md) explica cómo se usa; esto explica cómo está hecho.

## Qué es y para quién

Un juego local, tipo Factorio, para aprender LangGraph. Quien lo encargó se siente cómodo con Python, prefiere que otro escriba el código y quiere, más adelante, ofrecer agentes hechos con LangGraph como servicio.

Decisiones ya tomadas:

- **Se aprende jugando, no leyendo.** Antes hubo un curso por lecciones y se descartó por ser una «caja negra». No volver a ese formato.
- **La referencia de interfaz es Factorio:** barra rápida chica, ventana con la E, máquina en la mano, carteles al pasar el mouse.
- **Textos en español rioplatense e inglés, cortos y sin jerga.** El código está en español.
- **Cualquier proveedor de IA.** Ningún texto ni módulo depende de uno en particular: la lista está en `proveedores.py`.
- **Las llamadas a la IA pasan por Headroom** cuando está instalado.
- **Dependencias solo de fuentes oficiales** (PyPI, fijado en `pyproject.toml`). El navegador no carga nada de afuera.

## Comandos

```bash
uv run python -m fabrica        # el juego, en http://localhost:8123
uv run probar_conexion.py       # una llamada real y corta a tu proveedor (gasta tokens)
node --check fabrica/web/juego.js
```

No hay paso de compilación para el frontend. Los cambios en `fabrica/web/` se ven al recargar; los de Python necesitan reiniciar el servidor.

## Mapa

| Archivo | Qué tiene |
|---|---|
| `fabrica/maquinas.py` | Las máquinas (nodos), el estado `Ficha`, sus versiones simuladas y `construir()`, que convierte el dibujo en un `StateGraph` |
| `fabrica/servidor.py` | FastAPI: ejecuta la fábrica, maneja la clave y aplica las protecciones |
| `proveedores.py` | Los proveedores de IA: dirección, modelo recomendado y cómo pedirles que no razonen |
| `claves.py` | Dónde vive la conexión (proveedor, dirección, modelo y clave): llavero cifrado primero, `.env` después |
| `compresor.py` | Arranca Headroom y da la conexión. Si falla, sigue directo |
| `modelo.py` | `crear_modelo()`: el cliente para cualquier proveedor. `probar()`: comprueba una conexión antes de guardarla |
| `fabrica/web/juego.js` | Niveles, simulación, dibujo, controles, menú y ajustes |
| `fabrica/web/enciclopedia.js` | Textos de cada máquina, carteles y ventana de la E |
| `fabrica/web/idioma.js` | Las traducciones al inglés y `tr()` |
| `fabrica/web/arte.js` | Todo el dibujo en canvas. No hay imágenes |
| `fabrica/web/sonido.js` | Efectos sintetizados. No hay archivos de audio |
| `leccion_01_fundamentos.py`, `leccion_02_chatbot.py` | Restos del curso descartado. El juego no los usa |

## Cómo funciona

1. El jugador aprieta Arrancar. El navegador manda **un pedido por mensaje** a `POST /api/enviar`, con las máquinas, las cintas, el texto, `simulado` e `idioma`.
2. El servidor valida y llama a `construir()`. Solo entran al grafo las máquinas alcanzables desde la Entrada. Una salida sin cinta termina en `END`.
3. La respuesta es una línea de JSON por máquina que termina:
   - `{"tipo": "sale", "maquina": id, "cambios": {...}}`
   - `{"tipo": "pausa", "hilo": id}`: la Persona frenó el caso con `interrupt()`.
   - `{"tipo": "error", "mensaje": "..."}` o `{"tipo": "fin"}`
4. El navegador guarda esos resultados y los aplica cuando el mensaje dibujado llega a cada máquina. **La animación y la ejecución real van por separado.**
5. Para destrabar una pausa, `POST /api/decidir` con `hilo` y `aprobado` continúa el grafo con `Command(resume=...)`.

Cada máquina devuelve `puerto`: la salida por la que sigue el mensaje. Con una salida es una arista común; con dos, una condicional.

El navegador decide si un caso salió bien, en `problema()` de `juego.js`. El servidor no conoce los niveles.

En `localStorage` hay tres entradas: `fabrica` (niveles), `fabrica-sandbox` y `fabrica-ajustes` (incluye el orden de la barra y el idioma). Nunca la clave.

### Proveedores

Todos se usan con el formato de OpenAI (`/chat/completions`), que Anthropic y Google también aceptan. Para sumar uno alcanza con agregarlo a `PROVEEDORES`, al `Literal` de `ClaveNueva`, al `<select>` de `index.html` y a `PROVEEDOR` en `juego.js`.

Los modelos que razonan gastan el tope de tokens pensando y contestan vacío. Por eso, al guardar, `probar()` busca qué parámetro acepta cada modelo para no razonar y lo deja en `extras`. Si ninguno sirve, `modelo.py` sube el tope.

Los modelos recomendados envejecen: revisarlos en la página de cada proveedor.

### Idiomas

El español es la clave: `tr("Nivel {}", 2)` busca ese texto en `EN`. **Al cambiar un texto en español hay que cambiar también su entrada en `idioma.js`,** o en inglés aparece en español. `h()` traduce solo su `textContent`.

Los avisos del servidor viajan en español y los traduce el navegador, así que no llevan datos adentro. Lo que depende del idioma de verdad (pedidos, respuestas simuladas, instrucciones del Redactor) está en `maquinas.py`.

## Seguridad: no romper

La clave del usuario es lo único valioso que maneja esta app.

- **La clave nunca vuelve al navegador.** `claves.estado()` dice dónde está, no cuál es.
- **La dirección se guarda junto con la clave,** en la misma entrada del llavero, y la clave guardada no se reutiliza para otra dirección. Así nadie puede desviarla a un servidor ajeno.
- **Solo `https`,** salvo una IA en esta misma computadora.
- **Nunca va a variables de entorno, registros ni mensajes de error.** Por eso se usa `SecretStr`, el manejador de validación no repite lo enviado y los errores de autenticación se registran sin detalle.
- **Solo llaveros que cifran** (lista `SEGUROS`). Si no hay uno, no se guarda: no agregar una alternativa en texto plano.
- **El servidor escucha solo en `127.0.0.1`,** acepta solo los nombres `localhost` y `127.0.0.1`, y rechaza todo pedido que no sea GET o HEAD si su `Origin` no es el propio.
- **La política de contenido (CSP) es estricta:** nada de scripts o estilos en línea, ni recursos externos. Para estilos dinámicos se usa `elemento.style` desde JS.
- **Headroom se conecta por un socket en una carpeta privada,** no por un puerto: otro programa podría ocupar el puerto y quedarse con la clave.
- **Textos con `textContent`,** nunca `innerHTML`: los mensajes los escribe el usuario o la IA.
- **`.env` no se sube.** Antes de cada subida, revisar lo que entra.

Límite conocido: un programa malicioso con el mismo usuario puede pedirle la clave al llavero desbloqueado.

## Agregar una máquina

1. `maquinas.py`: la función, su entrada en `TIPOS` y, si anota algo nuevo, el campo en `Ficha`. Si usa IA, también una versión en `SIMULADAS`.
2. `servidor.py`: sumarla al `Literal` de `Maquina.tipo`.
3. `juego.js`: `TIPOS`, `TODAS` (cambia cortes como `TODAS.slice(0, 4)` de los niveles), los valores iniciales de `opciones.barra` (siempre 9 casillas), el texto flotante en `avanzar()` y, si hay un dato nuevo, `ficha()`.
4. `arte.js`: su dibujo en `DIBUJOS` y, si hay un dato nuevo, su sello en `mensaje()` y su ícono en `dato()`.
5. `enciclopedia.js`: su ficha en `COSAS`, su lugar en `GRUPOS` y el dato en `DATOS`.
6. `idioma.js`: todos sus textos en `EN` y su nombre en `CODIGO`.

El tiempo de cada máquina está dos veces: `min` en `juego.js` y `tiempo` en `enciclopedia.js`. Cambiar los dos.

Los `id` son letras minúsculas sin acento y hasta cuatro números (`caja4`).

## Probar

**No hay pruebas automáticas.** Hasta ahora se probó a mano en el navegador y con scripts descartables.

Para probar sin tocar la clave real ni gastar, conviene un servidor aparte. Guardarlo fuera del repositorio y correrlo desde la raíz con `uv run python ruta/al/archivo.py`:

```python
import sys, tempfile
sys.path.insert(0, ".")
from pathlib import Path
import claves

# Otro .env y otro lugar del llavero: la clave real queda afuera.
claves.ARCHIVO = Path(tempfile.mkdtemp()) / ".env"
claves.SERVICIO = "fabrica-prueba"
claves.ARCHIVO.write_text("USAR_HEADROOM=no\n")

import uvicorn
import fabrica.maquinas as maquinas
import fabrica.servidor as servidor

def prohibido(*a, **k):
    raise AssertionError("se intentó usar la IA real")

maquinas.crear_modelo = prohibido
uvicorn.run(servidor.app, host="127.0.0.1", port=8125, log_level="warning")
```

Qué mirar después de un cambio: los tres niveles sin IA, los dos idiomas, que una fábrica mal armada pierda, la Persona (aprobar y rechazar), la ventana de la E, la consola sin errores, 375 px de ancho y «Textos grandes».

## Cosas que ya mordieron

- Con la pestaña oculta el navegador no dibuja. La simulación sigue con un `setInterval`.
- Dibujar todo en cada cuadro era lento sin placa de video. Hay dos lienzos: `#fondo` (quieto, se rehace solo si cambia `firma`) y `#lienzo` (lo que se mueve). Las máquinas paradas se reutilizan ya dibujadas.
- `medir()` resta el alto de la barra para que nada quede tapado.
- «Textos grandes» usa `zoom`: las alturas de las ventanas se dividen por `--z`.
- El `Origin` de las pruebas con `curl` tiene que coincidir con la dirección usada, o responde 403.
- Google contesta 400, y no 401, cuando la clave está mal: ver `clave_rechazada()`.
- Headroom solo arma direcciones terminadas en `/v1`. Con las demás, `compresor.py` va directo.
- `InMemorySaver` guarda todo en memoria: al reiniciar se pierden los casos en espera.

## Qué falta

Nada de esto está empezado:

- Jugar con claves verdaderas de OpenAI, Anthropic y Google. Se probó la conexión con claves inventadas y el resto con un proveedor simulado.
- Pruebas automáticas de `construir()`, de las protecciones del servidor y de los niveles.
- Más niveles: ciclos, varios agentes, memoria entre conversaciones y reintentos.
- Para ofrecerlo como servicio haría falta otro diseño: usuarios, claves por cliente, límites de gasto, una base de datos para los casos en espera y monitoreo. El servidor actual no es el punto de partida para publicar.
