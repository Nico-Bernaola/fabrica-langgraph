# Guía para retomar el proyecto

Para cualquier persona o modelo que siga este trabajo. El [README](README.md) explica cómo se usa; esto explica cómo está hecho.

## Qué es y para quién

Un juego local, tipo Factorio, para aprender LangGraph. Quien lo encargó se siente cómodo con Python, prefiere que otro escriba el código y quiere, más adelante, ofrecer agentes hechos con LangGraph como servicio.

Decisiones ya tomadas:

- **Se aprende jugando, no leyendo.** Antes hubo un curso por lecciones y se descartó por ser una «caja negra». No volver a ese formato.
- **La referencia de interfaz es Factorio:** barra rápida chica, ventana con la E, máquina en la mano, carteles al pasar el mouse.
- **Textos del juego en español neutro (de «tú») e inglés, con el tono de un videojuego:** cortos, claros y sin jerga, ni formales ni coloquiales. Nada de voseo ni «plata» por dinero. El código está en español.
- **Cualquier proveedor de IA.** Ningún texto ni módulo depende de uno en particular: la lista está en `proveedores.py`.
- **Las llamadas a la IA pasan por Headroom** cuando está instalado.
- **Dependencias solo de fuentes oficiales** (PyPI, fijado en `pyproject.toml`). El navegador no carga nada de afuera.

## Comandos

```bash
uv run python -m fabrica        # el juego, en http://localhost:8123
node --check fabrica/web/juego.js
```

No hay paso de compilación para el frontend. Los cambios en `fabrica/web/` se ven al recargar; los de Python necesitan reiniciar el servidor.

## Mapa

| Archivo | Qué tiene |
|---|---|
| `fabrica/maquinas.py` | Las máquinas (nodos), el estado `Ficha`, sus versiones simuladas y `construir()`, que convierte el dibujo en un `StateGraph` |
| `fabrica/servidor.py` | FastAPI: ejecuta la fábrica, maneja la clave y aplica las protecciones |
| `proveedores.py` | Los proveedores de IA: dirección, modelo recomendado y cómo pedirles que no razonen |
| `entrada_openrouter.py` | Conectar la IA iniciando sesión en OpenRouter (OAuth con PKCE) |
| `claves.py` | Dónde vive la conexión (proveedor, dirección, modelo y clave): llavero cifrado primero, `.env` después |
| `compresor.py` | Arranca Headroom y da la conexión. Si falla, sigue directo |
| `modelo.py` | `crear_modelo()`: el cliente para cualquier proveedor. `probar()`: comprueba una conexión antes de guardarla |
| `fabrica/web/juego.js` | Niveles, simulación, dibujo, controles, menú y ajustes |
| `fabrica/web/enciclopedia.js` | Textos de cada máquina, carteles y ventana de la E |
| `fabrica/web/idioma.js` | Las traducciones al inglés y `tr()` |
| `fabrica/web/arte.js` | Todo el dibujo en canvas. No hay imágenes |
| `fabrica/web/ventanas.js` | Arrastrar las ventanas y los paneles |
| `fabrica/web/sonido.js` | Efectos sintetizados. No hay archivos de audio |

## Cómo funciona

1. El jugador presiona Iniciar. El navegador manda **un pedido por mensaje** a `POST /api/enviar`, con las máquinas, las cintas, el texto, `simulado` e `idioma`.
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

### IA real: aviso y condiciones

Todo camino a la IA real pasa por `pedirIA()` en `juego.js`: muestra las condiciones una vez (`CONDICIONES` es su versión: subirla si cambian), y si falta la conexión abre Ajustes y sigue solo al cerrarlo. Al abrir el juego, el sandbox empieza con IA simulada (`iaSandbox`), y al pasar a la real manda un mensaje por vez, para no gastar sin querer.

Con las condiciones ya aceptadas, cada entrada a una pantalla con IA real muestra un aviso chico (`avisarIA()`, `#aviso-ia`), también al volver del menú. Se apaga con su casilla y se recupera en Ajustes (`opciones.avisarIA`). El aviso se va solo a los 8 segundos y espera si el mouse está encima. Su botón abre las condiciones en modo lectura, con «Desactivar IA real»: pasa a la simulada y deja la conexión guardada.

**Quien hizo el juego no recibe claves de nadie, nunca: fue un pedido de quien lo encargó.** Cada persona corre el juego en su computadora, y la clave queda en el llavero de su sistema. No agregar ningún servidor propio por el que pasen claves. Las condiciones son un aviso en lenguaje simple, no las revisó un abogado.

### Iniciar sesión en OpenRouter

`POST /api/clave/entrar` da la dirección a la que va el navegador, y OpenRouter lo devuelve a `GET /conectar` con un código de un solo uso. El servidor lo cambia por la clave, la guarda en el llavero y vuelve al menú con `/?conexion=` y una palabra, nunca con datos. El `state` y el verificador viven solo en memoria, sirven una vez y vencen a los 10 minutos: no quitarlos, evitan que otra página conecte el juego a una cuenta ajena.

Si algún día se publica el juego, este es el camino: cada visitante paga lo suyo. Para cumplir la regla de no recibir claves, el navegador tendría que hacer el intercambio y hablar directo con OpenRouter, sin que la clave pase por un servidor propio.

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

### Tiempo y pausa

`pausa` y `velocidad` viven en `juego.js` y solo frenan la animación: lo que el servidor ya empezó, termina igual. Con `pausa` no corre `avanzar()`, pero la cámara, las ventanas y la decisión de la Persona siguen andando. Ningún panel se cierra solo ni por tocar el terreno: fue un pedido de quien lo encargó. La única excepción, también a pedido, es `#aviso-ia`.

### Cintas

Las tiende quien juega: fue un pedido de quien lo encargó, porque el trazado automático daba vueltas feas. Cada cinta guarda su recorrido en `casillas`. Las partidas viejas no lo tienen y se trazan solas al cargar.

- `tender()` sigue la mano, pero la alisa: `camino()` abarata las casillas por donde pasó y encarece los giros. Soltar fija lo tendido, así que una forma rara se arma de a tramos. Volver sobre la cinta la acorta.
- Sin `hasta`, está a medio tender: se ve y se puede continuar desde la punta, pero no viaja al servidor. Para saber si una salida está conectada se usa `llega()`, no `cintaDe()`. Un mensaje que entra ahí se pierde al final; con «basura» ni entra, porque para el Clasificador esa salida no existe.
- A mano, dos cintas no se cruzan: chocan. `rutear()` rehace solo las que una máquina cortó o tapó, y ahí sí permite cruces: mover una máquina nunca desconecta la fábrica.
- Se entra por las tres casillas de cada lado (`bocas()`), y también por la derecha en las máquinas sin salidas. Con una sola entrada por lado volvían las curvas.

### Qué se muestra primero

En todo panel con un mensaje van arriba, y sin scroll, quién escribe, qué dijo y la respuesta. Después, solo los datos que ya tiene: nada de filas «sin datos». Lo arma `ficha()`. En la ventana de una máquina, lo que tiene adentro va antes que su explicación.

### Información del negocio

Es un solo texto para toda la fábrica (`opciones.negocio`; vacío quiere decir el de ejemplo, `NEGOCIO`). Lo agrega la máquina `informacion`, sin IA: escribe `Ficha.negocio` y el Redactor lo lee después. Sin pasar por ella, el Redactor no conoce el negocio. Fue un pedido de quien lo encargó: que se vea en el dibujo de dónde sale ese dato. Reemplazó a un interruptor dentro del Redactor.

Los niveles con objetivo no tienen esa máquina: ahí el navegador manda `negocio_incluido` y el mensaje entra con el texto puesto. Por eso una fábrica hecha en los niveles, o guardada antes de este cambio, dejaría de contestar en el modo libre. `ponerInformacion()` le agrega la máquina una sola vez (`conInformacion` en la partida guardada); si después se quita, no vuelve.

El Redactor anota `informado` en la ficha: dice qué recibió, no si la respuesta es cierta.

Al cliente nunca se le dice «no tengo ese dato»: fue un pedido de quien lo encargó. Si falta algo, el Redactor le avisa que lo consulta con el equipo y anota `pendiente` (la IA lo indica empezando con la palabra PENDIENTE; `_sin_marca()` la quita aunque la ponga en el medio). Se descartó frenar el caso para preguntarle al jugador: era demasiado para lo que resuelve.

La IA simulada contesta con el renglón que habla del mismo tema (`TEMAS`). No agregarle un buscador de verdad.

### Mensajes basura

Los separa el Clasificador, porque ya lee cada mensaje: otra máquina con IA sería una llamada más por cliente. La salida `basura` es opcional. Si no tiene cinta, `construir()` ni la menciona en las instrucciones y todo funciona como antes (`_con_basura()`). En los niveles con objetivo no aparece: la muestra el `get puertos()` de `juego.js` cuando la Papelera está disponible.

`papelera()` no tiene salidas ni usa IA: el caso termina ahí. La lista vive en el navegador (`papelera` en `juego.js`, se guarda con la partida, máximo `EN_PAPELERA`) y es una sola para todas las Papeleras. Nada se destruye solo: fue un pedido de quien lo encargó.

Está separada por motivo, y el motivo es la salida por la que llegó (`por`; en las partidas viejas se deduce en `motivo()`). Una copia muestra además qué pasó con su original (`original`, lo anota `anotarRespuesta()`): sin ese dato no se puede saber si destruirla deja a alguien sin respuesta. Una salida nueva que suela ir a la Papelera se suma a `MOTIVOS`; si no, cae en «Otros».

Recuperar manda el mensaje otra vez desde la Entrada, con el mismo ticket y `rescatado`. Con esa marca el Clasificador no puede elegir `basura`: si no, la IA contradiría a la persona y el mensaje daría vueltas. No se usó `interrupt()` porque el caso tendría que seguir desde el principio, no desde la Papelera, y se perdería al reiniciar el servidor.

La máquina se llamó `trituradora` un rato. `cargar()` traduce ese nombre en las partidas guardadas.

### Límite de mensajes

`limite()` corta el gasto por abuso: es código común y va antes de la primera IA. El Clasificador no sirve para eso, porque reconocer basura ya cuesta una llamada y un mensaje bien escrito pasa igual.

La cuenta la lleva la librería `limits` y no código propio: **si algo ya está resuelto por una librería estándar, se usa esa; fue un pedido de quien lo encargó.** La cuenta es por `dia`, por máquina y por cliente, vive en memoria y se renueva con `empezarDia()`. Lo recuperado de la Papelera pasa sin contar. El valor inicial (`CUPO`) está dos veces: en `maquinas.py` y en `juego.js`.

### Quién escribe y qué es suyo

**El mensaje no prueba nada. La identidad y los permisos los resuelve el código, nunca la IA ni el texto: fue un pedido de quien lo encargó.** Aunque hoy todo sea inventado, es la base para crecer.

- `Ficha.cliente` es la sesión iniciada. En el juego la imita el navegador (`#quien` y `CUENTAS`), así que no es un control de acceso de verdad: en un servicio real la pone el servidor, desde la sesión o el canal.
- Cada pedido tiene su `cliente`. `_pedido_propio()` es la única puerta: el número del mensaje solo elige entre los pedidos propios. Cualquier máquina nueva que toque pedidos pasa por ahí.
- Uno ajeno y uno inexistente dan el mismo resultado y la misma respuesta, para no confirmar números.
- `caja()` vuelve a comprobarlo contra los datos: lo que mueve dinero no confía en la máquina anterior.
- La clave del Filtro incluye a la persona. Sin eso, nombrar un pedido ajeno bloqueaba el reclamo de su dueño.

Que la Caja reciba solo lo aprobado por una Persona es un consejo en su ficha, no una regla del código: el nivel 2 se juega sin Persona.

### Reclamos repetidos

`Ficha` es de un solo caso. Lo que comparten los casos va en el `Store` de LangGraph (`InMemoryStore`), uno por `dia`. El `dia` es un identificador que inventa el navegador en `empezarDia()`: se renueva con cada tanda, al detener y al volver al menú.

- `caja()` anota el pedido antes de pagar. Es la protección verdadera: funciona aunque no haya Filtro.
- `filtro()` ahorra trabajo, no protege. Puede ir en dos lugares y se da cuenta por `Ficha.tipo`, sin ajustes:
  - **Antes del Clasificador** (sin tipo): solo copias, por cliente y texto. No compara por pedido, porque preguntar por él y después reclamarlo son dos casos. «Repetido» va a la Papelera: así no se gasta IA. Fue idea de quien lo encargó.
  - **En la salida «reclamo»:** por cliente y número de pedido o, sin número, por cliente y texto.
- Pasan sin anotarse las consultas ya clasificadas, lo `rescatado` y quien no tiene cuenta.
- Si un caso termina en error, `olvidar()` borra sus notas: nadie lo atendió y el cliente tiene que poder insistir. Los pagos no se borran.
- En un servicio real las copias necesitan vencer (por ejemplo, a los pocos minutos): hoy duran todo el `dia`, y un segundo «hola» de la misma persona cuenta como copia.
- Mirar y anotar van juntos bajo `_candado`. Si se separan, dos reclamos a la vez cobran los dos. En un servicio real ese lugar lo ocupa una clave única en la base de datos.

## Agregar una clase de Buscador

Cada Buscador tiene una `clase`, y cada clase es una función que anota su propio dato. Las partidas viejas no la tienen: se toman como `pedidos`.

1. `maquinas.py`: los datos, la función `buscar_…`, su entrada en `BUSCADORES`, el campo en `Ficha` (`None` quiere decir que buscó y no encontró) y, si el Redactor lo usa, `redactor()` y `redactor_simulado()`.
2. `servidor.py`: el `Literal` de `Maquina.clase`.
3. `enciclopedia.js`: `CLASES` y `DATOS`. `juego.js`: `HALLAZGO`.
4. `arte.js`: `COLOR`, el sello en `mensaje()` y el ícono en `dato()`.
5. `idioma.js`: los textos y el nombre de la función en `CODIGO`.

El historial del cliente lo lee solo la Persona. No se le pasa al Redactor a propósito: es información interna.

## Agregar una máquina

1. `maquinas.py`: la función, su entrada en `TIPOS` y, si anota algo nuevo, el campo en `Ficha`. Si usa IA, también una versión en `SIMULADAS`.
2. `servidor.py`: sumarla al `Literal` de `Maquina.tipo`.
3. `juego.js`: `TIPOS`, `TODAS` (cambia cortes como `TODAS.slice(0, 4)` de los niveles; las nuevas van al final), los valores iniciales de `opciones.barra` (siempre 9 casillas), el texto flotante en `avanzar()` y, si hay un dato nuevo, `ficha()`.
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

Qué mirar después de un cambio: los tres niveles sin IA, los dos idiomas, que una fábrica mal armada pierda, la Persona (aprobar y rechazar), la ventana de la E, la consola sin errores, 375 px de ancho y el tamaño de la interfaz en 60 % y 120 %.

## Bitácora de problemas

`bitacora/` es un registro personal de quien encargó el juego: cómo se descubrió cada problema y cómo se resolvió. **Git la ignora y nunca se sube, ni al repositorio ni a ningún otro servicio** (nada de `git add -f`). Por eso puede faltar en una copia nueva.

Al resolver un problema, anotarlo ahí en el mismo momento, con el formato y el tope de líneas de su `README.md`. Incluye los errores de quien programa, no solo los del código, y qué falta comprobar.

## Cosas que ya mordieron

- Con la pestaña oculta el navegador no dibuja. La simulación sigue con un `setInterval`.
- Dibujar todo en cada cuadro era lento sin placa de video. Hay dos lienzos: `#fondo` (quieto, se rehace solo si cambia `firma`) y `#lienzo` (lo que se mueve). Las máquinas paradas se reutilizan ya dibujadas.
- Al arrastrar una máquina, las cintas se rehacen siempre desde el trazado que tenían al empezar (`arrastre.cintas`). Si se parte del paso anterior, cada cinta que la máquina roza queda deformada.
- El buscador de cintas (`camino()`) permite doblar en la última casilla. Si se le exige llegar derecho, con una sola casilla libre entre máquinas da vueltas raras.
- El terreno es más grande que la pantalla (`CAMPO`) y la cámara está en `camara`. Para pasar de pantalla a terreno se usa siempre `vista`. Mientras `camara.auto` sea verdadero, la fábrica se encuadra sola.
- Los nombres de las salidas se dibujan después de todas las máquinas, o la de al lado los tapa.
- Para simular toques en una pestaña oculta hay que forzar antes un cuadro (una captura alcanza): sin eso, las medidas son las viejas.
- `medir()` resta el alto de la barra para que nada quede tapado.
- El tamaño de la interfaz usa `zoom: var(--z)`. Adentro de esos elementos, toda medida que venga de afuera (`--abajo`, `vw`, `dvh`) se divide por `--z`.
- El `Origin` de las pruebas con `curl` tiene que coincidir con la dirección usada, o responde 403.
- Google contesta 400, y no 401, cuando la clave está mal: ver `clave_rechazada()`.
- Headroom solo arma direcciones terminadas en `/v1`. Con las demás, `compresor.py` va directo.
- `InMemorySaver` e `InMemoryStore` guardan todo en memoria: al reiniciar se pierden los casos en espera y el registro de devoluciones.

## Qué falta

Nada de esto está empezado:

- Iniciar sesión con una cuenta verdadera de OpenRouter. Se probó contra una imitación.
- Jugar con claves verdaderas de OpenAI, Anthropic y Google. Se probó la conexión con claves inventadas y el resto con un proveedor simulado.
- Pruebas automáticas de `construir()`, de las protecciones del servidor y de los niveles.
- Más niveles: ciclos, varios agentes, memoria entre conversaciones y reintentos.
- Identidad verdadera: hoy quien juega elige quién escribe. Antes de usar pedidos, dinero o clientes reales, tiene que salir de una sesión o del canal (número de WhatsApp) y la tiene que poner el servidor.
- Bloquear a quien manda basura: al destruir un mensaje en la Papelera, una persona puede marcar a quien lo envió, y a la tercera marca se lo frena en la Entrada, antes de gastar IA. Se dejó para un servicio real: acá los clientes son inventados y quien juega se bloquearía solo. Las marcas las pone siempre una persona, nunca la IA; vencen (por ejemplo, a los 30 días), el bloqueo se puede deshacer y la identidad viene del canal.
- Un tope de gasto por día para toda la fábrica. El Límite frena a una persona, no a muchas a la vez ni a quien cambia de número. Mientras tanto, el freno es el límite de gasto en la cuenta del proveedor.
- Un nivel con un troll, para enseñar el Límite.
- Para ofrecerlo como servicio haría falta otro diseño: usuarios, claves por cliente, límites de gasto, una base de datos para los casos en espera y monitoreo. El servidor actual no es el punto de partida para publicar.
