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

## Modos

- **Jugar:** tres niveles y un modo libre, con IA real. Necesita una clave de DeepRelay y gasta tokens.
- **Jugar sin IA:** los mismos niveles con IA simulada. Comparte el progreso con «Jugar».
- **Sandbox:** todas las máquinas, sin objetivos y con clientes al azar. IA simulada.

## Controles

| Control | Qué hace |
|---|---|
| E | Ver todas las máquinas, o cerrar la ventana abierta |
| 1 a 9 | Tomar una máquina de la barra |
| Clic | Poner la máquina, o abrir una que ya está |
| Arrastrar | Mover una máquina, o tender una cinta desde su flecha |
| Q | Soltar la máquina de la mano, o copiar la que señalás |
| Clic derecho sostenido | Quitar una máquina o una cinta |
| Ctrl+Z / Ctrl+Y | Deshacer / rehacer |
| Alt+clic | Ver la ficha de una máquina |

## La clave de DeepRelay

Cargala desde el juego, en **Ajustes**. Se comprueba y se guarda cifrada en el llavero de tu sistema; no queda en el navegador ni en la carpeta del proyecto.

También se puede usar un archivo `.env` (copiá `.env.example`), pero ahí queda **sin cifrar**. Git lo ignora: no lo subas nunca.

El llavero no protege de un programa malicioso que ya corra con tu usuario: podría pedirle la clave mientras tu sesión está abierta.

## Headroom (opcional)

Si tenés instalado [Headroom](https://pypi.org/project/headroom-ai/), las llamadas a la IA pasan por él para gastar menos tokens. Si no está, el juego habla directo con DeepRelay. Se apaga con `USAR_HEADROOM=no` en `.env`.

## Límites

- Corre solo en tu computadora. **No lo publiques en internet así como está:** no tiene usuarios, ni control de gasto, ni guarda nada en una base de datos.
- Los pedidos y las devoluciones son de mentira. No se mueve plata.
- Se probó en Linux con GNOME y en el navegador integrado de Claude (Chromium). En macOS y Windows no se probó.

## Para seguir desarrollando

Leé [AGENTS.md](AGENTS.md): explica cómo está armado, qué reglas de seguridad no hay que romper, cómo agregar una máquina y qué falta.

Las fuentes Overpass y Overpass Mono tienen su licencia en `fabrica/web/fuentes/`.
