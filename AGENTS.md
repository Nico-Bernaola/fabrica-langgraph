# Guide for picking up this project

For any person or model continuing this work. The [README](README.md) explains how to use it; this explains how it is built.

## What it is and who it's for

A local, Factorio-like game for learning LangGraph. The owner is comfortable with Python, prefers someone else to write the code, and later wants to offer agents built with LangGraph as a service.

Decisions already made:

- **You learn by playing, not by reading.** There used to be a lesson-based course, dropped for being a “black box”. Don't go back to that format.
- **Factorio is the interface reference:** small quick bar, window on E, machine in hand, cards on hover.
- **In-game texts are in neutral Spanish (“tú”) and English, with a videogame tone:** short, clear and free of jargon, neither formal nor colloquial. No voseo, and no “plata” for money.
- **The repository is in English:** file and folder names, documentation and commit messages. The owner asked for this. The code inside the files (identifiers and comments) is still in Spanish.
- **Any AI provider.** No text or module depends on a particular one: the list is in `providers.py`.
- **AI calls go through Headroom** when it is installed.
- **Dependencies only from official sources** (PyPI, pinned in `pyproject.toml`). The browser loads nothing external.

## Commands

```bash
uv run python -m factory        # the game, at http://localhost:8123
node --check factory/web/game.js
```

The frontend has no build step. Changes in `factory/web/` show on reload; Python changes need a server restart.

## Map

| File | What it holds |
|---|---|
| `factory/machines.py` | The machines (nodes), the `Ficha` state (the ticket), their simulated versions, and `construir()`, which turns the drawing into a `StateGraph` |
| `factory/server.py` | FastAPI: runs the factory, handles the key and applies the protections |
| `providers.py` | The AI providers: address, recommended model, and how to ask them not to reason |
| `openrouter_login.py` | Connecting the AI by signing in to OpenRouter (OAuth with PKCE) |
| `keys.py` | Where the connection lives (provider, address, model and key): encrypted keyring first, `.env` second |
| `compressor.py` | Starts Headroom and provides the connection. If it fails, the game goes direct |
| `model.py` | `crear_modelo()`: the client for any provider. `probar()`: checks a connection before saving it |
| `factory/web/game.js` | Levels, simulation, drawing, controls, menu and settings |
| `factory/web/encyclopedia.js` | Each machine's texts, the cards, and the E window |
| `factory/web/language.js` | The English translations and `tr()` |
| `factory/web/art.js` | All the canvas drawing. There are no images |
| `factory/web/windows.js` | Dragging windows and panels |
| `factory/web/sound.js` | Synthesized effects. There are no audio files |

Machine ids in the code, and their English names in the game: `entrada` Entrance, `salida` Truck, `redactor` Writer, `clasificador` Sorter, `buscador` Finder, `caja` Cashier, `persona` Person, `filtro` Filter, `papelera` Trash bin, `limite` Limiter, `informacion` Info board.

## How it works

1. The player presses Start. The browser sends **one request per message** to `POST /api/enviar`, with the machines, the belts, the text, `simulado` (simulated) and `idioma` (language).
2. The server validates and calls `construir()`. Only machines reachable from the Entrance enter the graph. An output with no belt ends in `END`.
3. The response is one line of JSON per machine that finishes:
   - `{"tipo": "sale", "maquina": id, "cambios": {...}}`
   - `{"tipo": "pausa", "hilo": id}`: the Person stopped the case with `interrupt()`.
   - `{"tipo": "error", "mensaje": "..."}` or `{"tipo": "fin"}`
4. The browser stores those results and applies them when the drawn message reaches each machine. **The animation and the real run are separate.**
5. To release a pause, `POST /api/decidir` with `hilo` and `aprobado` continues the graph with `Command(resume=...)`.

Each machine returns `puerto`: the output the message leaves through. With one output it is a plain edge; with more, a conditional one.

The browser decides whether a case went well, in `problema()` in `game.js`. The server knows nothing about levels.

`localStorage` has three entries: `fabrica` (levels), `fabrica-sandbox` and `fabrica-ajustes` (which includes the bar order and the language). Never the key. **Don't rename these entries, or the keyring entry `fabrica-langgraph` in `keys.py`:** players would lose their factories and their connection.

### Providers

All of them are used with the OpenAI format (`/chat/completions`), which Anthropic and Google also accept. To add one, add it to `PROVEEDORES`, to the `Literal` in `ClaveNueva`, to the `<select>` in `index.html` and to `PROVEEDOR` in `game.js`.

Reasoning models spend the token cap thinking and reply with nothing. So, when saving, `probar()` finds out which parameter each model accepts to skip reasoning and stores it in `extras`. If none works, `model.py` raises the cap.

Recommended models age: check them on each provider's page.

### Real AI: notice and terms

Every path to real AI goes through `pedirIA()` in `game.js`: it shows the terms once (`CONDICIONES` is their version: raise it if they change), and if no connection exists it opens Settings and continues on its own when that closes. When the game opens, the sandbox starts with simulated AI (`iaSandbox`), and on switching to real AI it sends one message at a time, to avoid accidental spending.

Once the terms are accepted, every entry to a screen with real AI shows a small notice (`avisarIA()`, `#aviso-ia`), also when coming back from the menu. Its checkbox turns it off and Settings brings it back (`opciones.avisarIA`). The notice leaves on its own after 8 seconds and waits while the mouse is over it. Its button opens the terms in read-only mode, with “Turn off real AI”: it switches to simulated and keeps the connection saved.

**Whoever made the game never receives anyone's keys: the owner asked for this.** Each person runs the game on their own computer, and the key stays in their system's keyring. Don't add any server of our own that keys pass through. The terms are a plain-language notice; no lawyer has reviewed them.

### Signing in to OpenRouter

`POST /api/clave/entrar` gives the address the browser goes to, and OpenRouter sends it back to `GET /conectar` with a single-use code. The server exchanges it for the key, stores it in the keyring and returns to the menu with `/?conexion=` and one word, never with data. The `state` and the verifier live only in memory, work once and expire after 10 minutes: don't remove them, they stop another page from connecting the game to someone else's account.

If the game is ever published, this is the way: each visitor pays for their own use. To keep the rule of never receiving keys, the browser would have to do the exchange and talk to OpenRouter directly, without the key passing through a server of ours.

### Languages

Spanish is the key: `tr("Nivel {}", 2)` looks that text up in `EN`. **When you change a Spanish text, change its entry in `language.js` too,** or it shows in Spanish when playing in English. `h()` translates only its `textContent`.

Server notices travel in Spanish and the browser translates them, so they carry no data inside. Whatever truly depends on the language (orders, simulated replies, the Writer's instructions) is in `machines.py`.

## Security: don't break

The user's key is the only valuable thing this app handles.

- **The key never goes back to the browser.** `keys.estado()` says where it is, not what it is.
- **The address is stored together with the key,** in the same keyring entry, and the stored key is not reused for another address. That way nobody can divert it to someone else's server.
- **Only `https`,** except for an AI on this same computer.
- **It never goes to environment variables, logs or error messages.** That's why `SecretStr` is used, the validation handler doesn't repeat what was sent, and authentication errors are logged without detail.
- **Only keyrings that encrypt** (the `SEGUROS` list). If there is none, nothing is stored: don't add a plain-text alternative.
- **The server listens only on `127.0.0.1`,** accepts only the names `localhost` and `127.0.0.1`, and rejects any request other than GET or HEAD whose `Origin` isn't its own.
- **The content security policy (CSP) is strict:** no inline scripts or styles, and no external resources. For dynamic styles, use `element.style` from JS.
- **Headroom is reached through a socket in a private folder,** not through a port: another program could take the port and keep the key.
- **Texts go in with `textContent`,** never `innerHTML`: messages are written by the user or the AI.
- **`.env` is never uploaded.** Before each push, check what goes in.

Known limit: a malicious program running as the same user can ask the unlocked keyring for the key.

### Time and pause

`pausa` and `velocidad` live in `game.js` and only slow the animation: whatever the server already started finishes anyway. While `pausa` is on, `avanzar()` doesn't run, but the camera, the windows and the Person's decision keep working. No panel closes on its own or by touching the ground: the owner asked for this. The only exception, also requested, is `#aviso-ia`.

### Belts

The player lays them: the owner asked for this because automatic routing made ugly detours. Each belt stores its route in `casillas` (cells). Old saves don't have it and are routed on load.

- `tender()` follows the hand but smooths it: `camino()` makes the cells the hand passed through cheaper and turns more expensive. Letting go fixes what is laid, so an odd shape is built in stretches. Going back over the belt shortens it.
- Without `hasta` (destination), a belt is half laid: it is visible and can be continued from its tip, but it isn't sent to the server. To know whether an output is connected use `llega()`, not `cintaDe()`. A message that enters one is lost at the end; with `basura` (junk) it doesn't even enter, because for the Sorter that output doesn't exist.
- By hand, two belts never cross: they collide. `rutear()` only rebuilds the ones a machine cut or covered, and there it does allow crossings: moving a machine never disconnects the factory.
- Belts enter through the three cells on each side (`bocas()`), and also from the right on machines with no outputs. With a single entry per side the ugly curves came back.

### What is shown first

In every panel with a message, who writes, what they said and the reply go at the top, without scrolling. After that, only the data it already has: no “no data” rows. `ficha()` builds it. In a machine's window, what it holds goes before its explanation.

### Business information

It is a single text for the whole factory (`opciones.negocio`; empty means the example one, `NEGOCIO`). The `informacion` machine adds it, with no AI: it writes `Ficha.negocio` and the Writer reads it later. Without passing through it, the Writer doesn't know the business. The owner asked for this, so the drawing shows where that data comes from. It replaced a switch inside the Writer.

Levels with a goal don't have that machine: there the browser sends `negocio_incluido` and the message enters with the text already set. So a factory built in the levels, or saved before this change, would stop answering in free mode. `ponerInformacion()` adds the machine just once (`conInformacion` in the saved game); if it is removed later, it doesn't come back.

The Writer records `informado` on the ticket: it says what it received, not whether the reply is true.

Customers are never told “I don't have that information”: the owner asked for this. If something is missing, the Writer says it will check with the team and records `pendiente` (the AI signals it by starting with the word PENDIENTE; `_sin_marca()` removes it even if it lands in the middle). Stopping the case to ask the player was ruled out: too much for what it solves.

The simulated AI answers with the line about the same topic (`TEMAS`). Don't add a real search engine to it.

### Junk messages

The Sorter separates them, because it already reads every message: another AI machine would be one more call per customer. The `basura` output is optional. If it has no belt, `construir()` doesn't even mention it in the instructions and everything works as before (`_con_basura()`). It doesn't appear in levels with a goal: `get puertos()` in `game.js` shows it when the Trash bin is available.

`papelera()` has no outputs and uses no AI: the case ends there. The list lives in the browser (`papelera` in `game.js`, saved with the game, at most `EN_PAPELERA`) and is shared by all Trash bins. Nothing is destroyed on its own: the owner asked for this.

It is split by reason, and the reason is the output the message came through (`por`; in old saves `motivo()` works it out). A copy also shows what happened to its original (`original`, recorded by `anotarRespuesta()`): without that, there is no way to know whether destroying it leaves someone unanswered. A new output that usually goes to the Trash bin is added to `MOTIVOS`; otherwise it falls under “Others”.

Recovering sends the message again from the Entrance, with the same ticket and `rescatado`. With that mark the Sorter can't choose `basura`: otherwise the AI would contradict the person and the message would go round in circles. `interrupt()` wasn't used because the case would have to continue from the beginning, not from the Trash bin, and it would be lost on a server restart.

The machine was briefly called `trituradora`. `cargar()` translates that name in saved games.

### Message limit

`limite()` cuts spending caused by abuse: it is ordinary code and goes before the first AI. The Sorter can't do this, because recognizing junk already costs a call and a well-written message passes anyway.

The `limits` library does the counting, not our own code: **if a standard library already solves something, use it; the owner asked for this.** The count is per `dia` (day), per machine and per customer, lives in memory and is renewed by `empezarDia()`. Whatever is recovered from the Trash bin passes without counting. The initial value (`CUPO`) is in two places: `machines.py` and `game.js`.

### Who writes and what is theirs

**The message proves nothing. Identity and permissions are resolved by code, never by the AI or the text: the owner asked for this.** Even though everything is made up today, this is the base to grow on.

- `Ficha.cliente` is the signed-in session. In the game the browser imitates it (`#quien` and `CUENTAS`), so it isn't real access control: in a real service the server sets it, from the session or the channel.
- Each order has its `cliente`. `_pedido_propio()` is the only door: the number in the message only chooses among the customer's own orders. Any new machine that touches orders goes through it.
- Someone else's order and one that doesn't exist give the same result and the same reply, so numbers are never confirmed.
- `caja()` checks it again against the data: whatever moves money doesn't trust the previous machine.
- The Filter's key includes the person. Without that, naming someone else's order blocked its owner's claim.

That the Cashier should only receive what a Person approved is advice on its card, not a rule in the code: level 2 is played without a Person.

### Repeated claims

`Ficha` belongs to a single case. What cases share goes in LangGraph's `Store` (`InMemoryStore`), one per `dia`. The `dia` is an identifier the browser makes up in `empezarDia()`: it is renewed with each batch, on stopping, and on going back to the menu.

- `caja()` records the order before paying. It is the real protection: it works even without a Filter.
- `filtro()` saves work, it doesn't protect. It can go in two places and works out which from `Ficha.tipo`, with no settings:
  - **Before the Sorter** (no type yet): copies only, by customer and text. It doesn't compare by order, because asking about one and then claiming it are two cases. `repetido` goes to the Trash bin: no AI is spent that way. This was the owner's idea.
  - **On the `reclamo` (claim) output:** by customer and order number or, without a number, by customer and text.
- Already sorted questions, anything `rescatado`, and people with no account pass without being recorded.
- If a case ends in an error, `olvidar()` erases its notes: nobody served it, and the customer must be able to insist. Payments are not erased.
- In a real service copies need to expire (after a few minutes, for example): today they last the whole `dia`, and a second “hello” from the same person counts as a copy.
- Looking and recording go together under `_candado`. If they are split, two claims at once both get paid. In a real service a unique key in the database takes that place.

## Adding a kind of Finder

Each Finder has a `clase` (kind), and each kind is a function that records its own data. Old saves don't have it: they are treated as `pedidos`.

1. `machines.py`: the data, the `buscar_…` function, its entry in `BUSCADORES`, the field in `Ficha` (`None` means it looked and found nothing) and, if the Writer uses it, `redactor()` and `redactor_simulado()`.
2. `server.py`: the `Literal` in `Maquina.clase`.
3. `encyclopedia.js`: `CLASES` and `DATOS`. `game.js`: `HALLAZGO`.
4. `art.js`: `COLOR`, the stamp in `mensaje()` and the icon in `dato()`.
5. `language.js`: the texts, and the function's name in `CODIGO`.

Only the Person reads the customer's history. It is deliberately not passed to the Writer: it is internal information.

## Adding a machine

1. `machines.py`: the function, its entry in `TIPOS` and, if it records something new, the field in `Ficha`. If it uses AI, also a version in `SIMULADAS`.
2. `server.py`: add it to the `Literal` in `Maquina.tipo`.
3. `game.js`: `TIPOS`, `TODAS` (it changes slices such as `TODAS.slice(0, 4)` in the levels; new ones go at the end), the initial values of `opciones.barra` (always 9 slots), the floating text in `avanzar()` and, if there is new data, `ficha()`.
4. `art.js`: its drawing in `DIBUJOS` and, if there is new data, its stamp in `mensaje()` and its icon in `dato()`.
5. `encyclopedia.js`: its page in `COSAS`, its place in `GRUPOS` and the data in `DATOS`.
6. `language.js`: all its texts in `EN` and its name in `CODIGO`.

Each machine's time is in two places: `min` in `game.js` and `tiempo` in `encyclopedia.js`. Change both.

An `id` is lowercase letters without accents plus up to four digits (`caja4`).

## Testing

**There are no automated tests.** So far it has been tested by hand in the browser and with throwaway scripts.

To test without touching the real key or spending, use a separate server. Save it outside the repository and run it from the root with `uv run python path/to/file.py`:

```python
import sys, tempfile
sys.path.insert(0, ".")
from pathlib import Path
import keys

# Another .env and another place in the keyring: the real key stays out of it.
keys.ARCHIVO = Path(tempfile.mkdtemp()) / ".env"
keys.SERVICIO = "fabrica-prueba"
keys.ARCHIVO.write_text("USAR_HEADROOM=no\n")

import uvicorn
import factory.machines as machines
import factory.server as server

def forbidden(*a, **k):
    raise AssertionError("tried to use the real AI")

machines.crear_modelo = forbidden
uvicorn.run(server.app, host="127.0.0.1", port=8125, log_level="warning")
```

What to check after a change: the three levels without AI, both languages, that a badly built factory loses, the Person (approve and reject), the E window, a console without errors, a 375 px width, and the interface size at 60% and 120%.

## Problem log

`bitacora/` is the owner's personal log, in Spanish: how each problem was found and how it was solved. **Git ignores it and it is never uploaded, neither to the repository nor to any other service** (no `git add -f`). That's why it may be missing from a fresh copy.

When a problem is solved, write it down there right away, following the format and line cap in its `README.md`. Include mistakes made by whoever is programming, not only the code's, and what is still unchecked.

## Things that already bit us

- With the tab hidden the browser doesn't draw. The simulation carries on with a `setInterval`.
- Drawing everything on every frame was slow without a graphics card. There are two canvases: `#fondo` (still, redrawn only if `firma` changes) and `#lienzo` (what moves). Idle machines are reused already drawn.
- When dragging a machine, belts are always rebuilt from the route they had at the start (`arrastre.cintas`). Starting from the previous step leaves every belt the machine brushes past deformed.
- The belt pathfinder (`camino()`) allows turning in the last cell. If it has to arrive straight, with a single free cell between machines it makes odd detours.
- The ground is larger than the screen (`CAMPO`) and the camera is in `camara`. To go from screen to ground always use `vista`. While `camara.auto` is true, the factory frames itself.
- Output names are drawn after all the machines, or the neighbor covers them.
- To simulate touches in a hidden tab, force a frame first (a screenshot is enough): otherwise the measurements are the old ones.
- `medir()` subtracts the bar's height so nothing is covered.
- The interface size uses `zoom: var(--z)`. Inside those elements, every measurement from outside (`--abajo`, `vw`, `dvh`) is divided by `--z`.
- In `curl` tests the `Origin` has to match the address used, or it answers 403.
- Google answers 400, not 401, when the key is wrong: see `clave_rechazada()`.
- Headroom only builds addresses ending in `/v1`. For the rest, `compressor.py` goes direct.
- `InMemorySaver` and `InMemoryStore` keep everything in memory: on restart, waiting cases and the refund log are lost.

## What's missing

None of this has been started:

- Signing in with a real OpenRouter account. It was tested against an imitation.
- Playing with real OpenAI, Anthropic and Google keys. The connection was tested with made-up keys and the rest with a simulated provider.
- Automated tests for `construir()`, the server's protections and the levels.
- More levels: loops, several agents, memory across conversations, and retries.
- Real identity: today the player chooses who writes. Before using real orders, money or customers, it has to come from a session or from the channel (a WhatsApp number), and the server has to set it.
- Blocking people who send junk: when destroying a message in the Trash bin, a person can flag the sender, and on the third flag they are stopped at the Entrance, before any AI is spent. It was left for a real service: here customers are made up and players would block themselves. Flags are always set by a person, never by the AI; they expire (after 30 days, for example), the block can be undone, and the identity comes from the channel.
- A daily spending cap for the whole factory. The Limiter stops one person, not many at once or someone who changes numbers. Meanwhile, the brake is the spending limit on the provider's account.
- A level with a troll, to teach the Limiter.
- Offering it as a service would need a different design: users, keys per customer, spending limits, a database for waiting cases, and monitoring. The current server is not the starting point for publishing.
