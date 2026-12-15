# Fábrica

Un juego para aprender [LangGraph](https://langchain-ai.github.io/langgraph/) construyendo, inspirado en Factorio. Armás una fábrica que atiende a los clientes de una tienda: las máquinas hacen el trabajo, las cintas las conectan y los mensajes viajan de una a otra. Lo que dibujás se ejecuta de verdad como un grafo de LangGraph.

![Una fábrica a medio construir](docs/captura.jpg)

| En el juego | En LangGraph |
|---|---|
| Máquina | Nodo |
| Cinta | Arista |
| Máquina con dos salidas | Arista condicional |
| Mensaje con sus sellos | Estado |
| Persona que aprueba | `interrupt()` |

## Empezar

Necesitás [uv](https://docs.astral.sh/uv/getting-started/installation/), que instala también la versión correcta de Python (3.13).

```bash
git clone https://github.com/Nico-Bernaola/fabrica-langgraph.git
cd fabrica-langgraph
uv run python -m fabrica
```

Después abrí http://localhost:8123

**Para probarlo no hace falta ninguna clave:** elegí «Jugar sin IA» o «Sandbox».

Está en español e inglés. El idioma se cambia en el menú o en Ajustes.

## Modos

- **Jugar:** tres niveles y un modo libre, con IA real. Necesita una clave de tu proveedor de IA y gasta tokens.
- **Jugar sin IA:** los mismos niveles con IA simulada. Comparte el progreso con «Jugar».
- **Sandbox:** todas las máquinas, sin objetivos y con clientes al azar. Empieza con IA simulada; arriba se cambia a la tuya.

La primera vez que elegís IA real, el juego avisa los costos, los riesgos y las condiciones. Si no tenés una IA conectada, te lleva a conectarla. Se vuelven a leer en Ajustes.

## Controles

| Control | Qué hace |
|---|---|
| E | Ver todas las máquinas, o cerrar la ventana abierta |
| 1 a 9 | Tomar una máquina de la barra |
| Clic | Poner la máquina, o abrir una que ya está |
| Arrastrar | Mover una máquina, o tender una cinta desde su flecha. Si la soltás antes de llegar, queda ahí: arrastrá su punta para alargarla o acortarla |
| Q | Soltar la máquina de la mano, o copiar la que señalás |
| Rueda | Acercar o alejar |
| Arrastrar el terreno, o W A S D | Mover la cámara |
| C | Centrar la fábrica |
| Clic derecho sostenido | Quitar una máquina o una cinta |
| Ctrl+Z / Ctrl+Y | Deshacer / rehacer |
| Alt+clic | Ver la ficha de una máquina |

Para leer qué dice cada cliente, tocá la Entrada. Para leer qué recibió, tocá el Camión. También podés tocar un mensaje mientras viaja.

Cada caso lleva un número de ticket, quién escribe y si es consulta o reclamo.

El tamaño de los botones y las ventanas se cambia en **Ajustes → Tamaño de la interfaz**.

## Qué puede buscar el Buscador

Seleccioná un Buscador ya colocado para elegir su clase. Para buscar dos cosas, poné dos seguidos.

| Clase | Qué necesita | Qué anota |
|---|---|---|
| Pedidos | Un número de 4 cifras en el mensaje, de un pedido de quien escribe | Producto, precio y entrega |
| Stock | El nombre de un producto | Unidades y precio |
| Envíos | Una ciudad | Días y costo |
| Clientes | Quién escribe | Compras y devoluciones |

## De quién es cada pedido

En los modos libres elegís quién escribe, junto al mensaje. Eso imita una sesión iniciada: el juego sabe quién es por ahí, nunca por lo que dice el texto. Cada cliente solo puede ver y reclamar **sus** pedidos. Uno ajeno responde igual que uno que no existe, aunque el mensaje jure ser el dueño. Lo comprueba código común, no la IA.

La Caja lo vuelve a comprobar antes de pagar, pero no sabe si un reclamo es una trampa. Conviene que solo reciba lo que aprobó una Persona.

## Controlar el tiempo

Abajo están pausa, play, ×2, ×3 y ×4. La barra espaciadora pausa y continúa. En pausa puedes abrir las máquinas, leer los mensajes y decidir con calma. Ningún caso vence: la Persona espera lo que haga falta.

## Reclamos repetidos

- **La Caja paga cada pedido una sola vez,** aunque llegue el mismo reclamo varias veces. Al seleccionarla se ve el registro de devoluciones.
- **El Filtro** separa lo nuevo de lo repetido. Puede ir en dos lugares, o en los dos:
  - **Primero de todo**, con «repetido» a una Papelera: frena las copias, el mismo texto de la misma persona, antes de gastar IA.
  - **En la salida «reclamo» del Clasificador**, con «repetido» al Redactor: reconoce el mismo pedido aunque cambien las palabras.

Lo que recuperás de la Papelera pasa siempre. Los mensajes «sin cuenta» también: no se puede saber si son de la misma persona.

El registro empieza de cero con cada tanda de mensajes, al detener la fábrica o al volver al menú. Los mensajes que escribes de a uno comparten el registro.

## Límite de mensajes

Reconocer un mensaje basura ya cuesta una llamada a la IA, y uno bien escrito puede pasar por cliente. El **Límite** frena a quien escribe de más antes de gastar nada: deja pasar unos pocos mensajes por persona y por día, y los demás salen por «excedido».

Va justo después de la Entrada. Conectá «excedido» a una Papelera. Al seleccionarlo elegís cuántos mensajes permite: 1, 3, 5 o 10. Los mensajes que escribís vos cuentan para la persona que elegiste; para volver a empezar, usá «Empezar otro día».

La cuenta la lleva [`limits`](https://limits.readthedocs.org), una librería muy usada para esto.

## Mensajes basura

El Clasificador puede separar la publicidad, las estafas y el texto sin sentido. Conecta su salida «basura» a una **Papelera**: los aparta sin contestar y sin gastar tokens en una respuesta. Sin esa cinta, siguen como consulta. Están en el modo libre y en el sandbox.

La IA puede equivocarse, así que nada se destruye solo. El número naranja de la Papelera dice cuántos mensajes faltan revisar. Al seleccionarla, decides qué hacer con cada uno:

- **Recuperar:** vuelve a la Entrada con el mismo ticket. El Clasificador ya no puede tomarlo como basura.
- **Destruir:** se borra para siempre.

Guarda los últimos 50 en tu navegador, aunque cierres el juego.

## Lo que la IA sabe del negocio

La máquina **Información** le agrega a cada mensaje un texto con lo que cualquiera puede saber de tu negocio: horario, envíos, pagos, productos. No usa IA ni contesta: le da contexto al Redactor. Va en cualquier punto antes de él, y al seleccionarla se edita el texto. Si un mensaje no pasa por ella, el Redactor no conoce el negocio. El texto es uno solo, aunque pongas varias.

Está en el modo libre y en el sandbox. En los tres niveles no hace falta: el Redactor ya trae ese texto y se edita ahí. Para datos que cambian seguido, como el stock, conviene un Buscador.

Si falta un dato, la IA le avisa al cliente que lo consulta con el equipo y el caso queda marcado como **pendiente**: alguien tiene que responderle. Agrega el dato al texto para la próxima vez. Eso reduce los inventos, pero no los elimina: lo importante, como pagar, lo decide siempre el código. Con IA real, el texto se envía a tu proveedor: no pongas claves ni datos privados.

## Conectar tu IA

**Lo más simple:** en **Ajustes**, tocá «Conectar con OpenRouter», iniciá sesión y aceptá. No hay que copiar ninguna clave. Las llamadas se pagan con el saldo de tu cuenta, y la clave que se crea viene con un tope propuesto de 5 dólares, que podés cambiar o anular en OpenRouter.

Si ya tenés una clave, elegí el proveedor y pegala:

| Proveedor | Modelo si no elegís uno |
|---|---|
| OpenAI | `gpt-6-luna` |
| OpenRouter | `openai/gpt-6-luna` |
| Anthropic | `claude-haiku-5-5` |
| Google | `gemini-3.5-flash-lite` |
| Otro | Escribís la dirección y el modelo. Sirve cualquier servicio compatible con OpenAI, o una IA en tu computadora como Ollama |

La clave se comprueba con un pedido mínimo, que gasta unos pocos tokens, y se guarda cifrada en el llavero de tu sistema; no queda en el navegador ni en la carpeta del proyecto.

También se puede usar un archivo `.env` (copiá `.env.example`), pero ahí queda **sin cifrar**. Git lo ignora: no lo subas nunca.

El llavero no protege de un programa malicioso que ya corra con tu usuario: podría pedirle la clave mientras tu sesión está abierta.

## Headroom (opcional)

Si tenés instalado [Headroom](https://pypi.org/project/headroom-ai/), las llamadas a la IA pasan por él para gastar menos tokens. Si no está, el juego habla directo con el proveedor. Con Google y con una IA local siempre habla directo. Se apaga con `USAR_HEADROOM=no` en `.env`.

## Límites

- Corre solo en tu computadora. **No lo publiques en internet así como está:** no tiene usuarios, ni control de gasto, ni guarda nada en una base de datos.
- Con IA real solo se jugó usando un servicio compatible con OpenAI. Con OpenAI, Anthropic y Google se comprobó la conexión, pero todavía no se jugó con una clave verdadera. El inicio de sesión de OpenRouter se probó contra una imitación, no con una cuenta real.
- Los pedidos y las devoluciones son de mentira. No se mueve plata.
- Se probó en Linux con GNOME y en el navegador integrado de Claude (Chromium). En macOS y Windows no se probó.

## Para seguir desarrollando

Leé [AGENTS.md](AGENTS.md): explica cómo está armado, qué reglas de seguridad no hay que romper, cómo agregar una máquina y qué falta.

Las fuentes Overpass y Overpass Mono tienen su licencia en `fabrica/web/fuentes/`.
