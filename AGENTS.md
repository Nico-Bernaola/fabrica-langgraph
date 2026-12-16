# Guide for picking up this project

For any person or model continuing this work. The [README](README.md) explains how to use it; this explains how it is built.

## What it is and who it's for

A local, Factorio-like game for learning LangGraph. The owner is comfortable with Python, prefers someone else to write the code, and later wants to offer agents built with LangGraph as a service.

Decisions already made:

- **You learn by playing, not by reading.** There used to be a lesson-based course, dropped for being a “black box”. Don't go back to that format.
- **Factorio is the interface reference:** small quick bar, window on E, machine in hand, cards on hover.
- **In-game texts are in neutral Spanish (“tú”) and English, with a videogame tone:** short, clear and free of jargon, neither formal nor colloquial. No voseo, and no “plata” for money.
- **The repository is in English:** file and folder names, documentation and commit messages. So is the code: identifiers and comments. The owner asked for this. What stays in Spanish is content: the texts of the game (they are the keys for the translation), the server notices and the prompts for the AI.
- **Any AI provider.** No text or module depends on a particular one: the list is in `providers.py`.
- **AI calls go through Headroom** when it is installed.
- **Dependencies only from official sources** (PyPI, pinned in `pyproject.toml`). The browser loads nothing external.

## Commands

```bash
uv run python -m factory        # the game, at http://localhost:8123
node --check factory/web/game.js
uv run python demo/check.py     # after changing a machine: is the online demo still the same?
node demo/check_levels.mjs      # after changing a level or a machine: can they all still be won?
```

The frontend has no build step. Changes in `factory/web/` show on reload; Python changes need a server restart.

## Map

| File | What it holds |
|---|---|
| `factory/machines.py` | The machines (nodes), the `Ticket` state, their simulated versions, and `build()`, which turns the drawing into a `StateGraph` |
| `factory/server.py` | FastAPI: runs the factory, handles the key and applies the protections |
| `providers.py` | The AI providers: address, recommended model, and how to ask them not to reason |
| `openrouter_login.py` | Connecting the AI by signing in to OpenRouter (OAuth with PKCE) |
| `keys.py` | Where the connection lives (provider, address, model and key): encrypted keyring first, `.env` second |
| `compressor.py` | Starts Headroom and provides the connection. If it fails, the game goes direct |
| `model.py` | `create_model()`: the client for any provider. `try_out()`: checks a connection before saving it |
| `factory/web/levels.js` | The levels: goal, messages, the factory each one gives, and `problem()`, which says what went wrong |
| `factory/web/game.js` | Simulation, drawing, controls, menu and settings |
| `factory/web/tutorial.js` | The tutorial: its steps, its marks on the ground and when each one is done |
| `factory/web/engine.js` | Online demo only: the simulated machines, in the browser |
| `demo/` | `build.py` makes the online demo; `check.py` compares its machines with the real ones; `check_levels.mjs` plays every level without a browser |
| `factory/web/encyclopedia.js` | Each machine's texts, the cards, and the E window |
| `factory/web/language.js` | The English translations and `tr()` |
| `factory/web/old-saves.js` | Reading and writing what is saved in the browser, and converting saves from before the code was in English |
| `factory/web/art.js` | All the canvas drawing. There are no images |
| `factory/web/windows.js` | Dragging windows and panels |
| `factory/web/sound.js` | Synthesized effects. There are no audio files |

Machine types in the code: `entrance`, `truck`, `writer`, `sorter`, `finder`, `cashier`, `person`, `filter`, `trash_bin`, `limiter`, `info_board`. Outputs: `out` (the only one), `question`, `claim`, `junk`, `yes`, `no`, `new`, `repeated`, `pass`, `over_limit`. The player never sees them: `TYPES` and `OUTPUT` in `game.js` have their names. The exception is the Code panel, which shows the real ones in both languages.

## How it works

1. The player presses Start. The browser sends **one request per message** to `POST /api/send`, with the machines, the belts, the text, `simulated` and `language`.
2. The server validates and calls `build()`. Only machines reachable from the Entrance enter the graph. An output with no belt ends in `END`.
3. The response is one line of JSON per machine that finishes:
   - `{"type": "step", "machine": id, "changes": {...}}`
   - `{"type": "pause", "thread": id}`: the Person stopped the case with `interrupt()`.
   - `{"type": "error", "message": "..."}` or `{"type": "end"}`
4. The browser stores those results and applies them when the drawn message reaches each machine. **The animation and the real run are separate.**
5. To release a pause, `POST /api/decide` with `thread` and `approved` continues the graph with `Command(resume=...)`.

Each machine returns `output`: the output the message leaves through. With one output it is a plain edge; with more, a conditional one.

The browser decides whether a case went well, in `problem()` in `levels.js`. The server knows nothing about levels.

`localStorage` has three entries: `factory` (levels: a factory for each one and which ones are completed), `factory-sandbox` and `factory-settings` (which includes the bar order and the language). Never the key. **Don't rename these entries, or the keyring entry `fabrica-langgraph` in `keys.py`:** players would lose their factories and their connection.

The code used to be in Spanish, and so was what it saved. Those saves still work: `old-saves.js` converts them on reading and leaves the old entries untouched, and `keys.py` accepts the old field and variable names (`OLD_FIELDS`, `OLD_NAMES`). Renaming anything that gets saved needs the same care.

### Providers

All of them are used with the OpenAI format (`/chat/completions`), which Anthropic and Google also accept. To add one, add it to `PROVIDERS`, to the `Literal` in `NewKey`, to the `<select>` in `index.html` and to `PROVIDER` in `game.js`.

Reasoning models spend the token cap thinking and reply with nothing. So, when saving, `try_out()` finds out which parameter each model accepts to skip reasoning and stores it in `extras`. If none works, `model.py` raises the cap.

Recommended models age: check them on each provider's page.

### Real AI: notice and terms

Every path to real AI goes through `requestAI()` in `game.js`: it shows the terms once (`TERMS` is their version: raise it if they change), and if no connection exists it opens Settings and continues on its own when that closes. When the game opens, the sandbox starts with simulated AI (`sandboxAI`), and on switching to real AI it sends one message at a time, to avoid accidental spending.

The selector at the top (`#ai-mode`) switches between simulated and real AI on every screen except the tutorial, also while the factory is running: `switchAI()` stops what was running. It must always be visible: the owner got stuck in real AI when it only appeared in the sandbox.

Once the terms are accepted, every entry to a screen with real AI shows a small notice (`warnAI()`, `#ai-notice`), also when coming back from the menu. Its checkbox turns it off and Settings brings it back (`settings.warnAI`). The notice leaves on its own after 8 seconds and waits while the mouse is over it. Its button opens the terms in read-only mode, with “Turn off real AI”: it switches to simulated and keeps the connection saved.

**Whoever made the game never receives anyone's keys: the owner asked for this.** Each person runs the game on their own computer, and the key stays in their system's keyring. Don't add any server of our own that keys pass through. The terms are a plain-language notice; no lawyer has reviewed them.

### Signing in to OpenRouter

`POST /api/key/login` gives the address the browser goes to, and OpenRouter sends it back to `GET /connect` with a single-use code. The server exchanges it for the key, stores it in the keyring and returns to the menu with `/?connection=` and one word, never with data. The `state` and the verifier live only in memory, work once and expire after 10 minutes: don't remove them, they stop another page from connecting the game to someone else's account.

If the game is ever published, this is the way: each visitor pays for their own use. To keep the rule of never receiving keys, the browser would have to do the exchange and talk to OpenRouter directly, without the key passing through a server of ours.

### Levels

Twenty levels in six chapters, plus free mode, all in `levels.js` (its first comment explains each field). **Each level teaches one thing, and the machine it needs is unlocked there.**

- Each level keeps its own factory. The first time, it starts from the previous level's (`carry`), from a given one (`start`, some of them broken on purpose) or from empty ground. “Restart this level” goes back to that and can be undone.
- The saved game remembers levels by `id`, not by number: levels can be added or moved without anyone losing progress. Never change an `id`. `perLevel()` in `old-saves.js` converts saves from when there were three levels and a single factory.
- What can only be known while it happens (whether the reply left before the money, whether the Person saw the history) is recorded by `record()`.
- With real AI, two messages can overtake each other. That is why a claim made twice is marked `same` on both: whichever arrives second is the repeated one.
- To add a level: write it in `levels.js`, its texts in `language.js` and one way of winning it in `demo/check_levels.mjs`. The check fails if it can't be won, if it is already won on arrival or if a text has no translation.

### Tutorial

`mode` is `tutorial`: its own factory, always with simulated AI and never saved. `tutorial.js` holds the steps and sees the game only through the object that `game.js` passes to `createTutorial()`.

- **A step ends when the player does it, not when they press “next”.** The only buttons are where there is something to look at.
- Steps aren't counted: the current one is the first whose `done()` is false, worked out from what is built. That is why undoing or removing something needs no extra code. `seen` keeps only what can't be read from the factory. Steps marked `again` show up in part 2 only if what was built in part 1 is gone.
- Time stops by itself on the first reply so the message can be opened (`tick()`), and Ana's message is lost on purpose: it teaches how to find what is missing.
- Start is disabled except in the steps that ask for it (`ready`).
- On finishing, `leaveTutorial()` copies the factory to the levels and starts at level 2, only if nothing had been built there. Otherwise the saved game isn't touched.

### Online demo

GitHub Pages only serves files, so the demo has no Python: `engine.js` repeats the simulated part of `machines.py` and gives the same events as the server. **There is no real AI and no place to type a key: that would break the rule of never receiving keys.** Its content policy doesn't let it connect anywhere.

- `demo/build.py` copies `factory/web/` and adds the class `demo` to `<body>`. `data-only="local"` and `data-only="demo"` in `index.html` say what shows in each one. Paths inside `factory/web/` are relative because the demo lives in a subfolder.
- **A machine changed in `machines.py` has to be changed in `engine.js` too.** `demo/check.py` runs random factories through both and shows any difference.
- To publish: build into an empty folder and push that folder's content to the `gh-pages` branch, which is what https://nico-bernaola.github.io/fabrica-langgraph/ shows. It doesn't update by itself.
- The repository is public: whatever is pushed, anyone can read.

### Languages

Spanish is the key: `tr("Nivel {}", 2)` looks that text up in `EN`. **When you change a Spanish text, change its entry in `language.js` too,** or it shows in Spanish when playing in English. `h()` translates only its `textContent`.

Server notices travel in Spanish and the browser translates them, so they carry no data inside. Whatever truly depends on the language (orders, simulated replies, the Writer's instructions) is in `machines.py`.

## Security: don't break

The user's key is the only valuable thing this app handles.

- **The key never goes back to the browser.** `keys.status()` says where it is, not what it is.
- **The address is stored together with the key,** in the same keyring entry, and the stored key is not reused for another address. That way nobody can divert it to someone else's server.
- **Only `https`,** except for an AI on this same computer.
- **It never goes to environment variables, logs or error messages.** That's why `SecretStr` is used, the validation handler doesn't repeat what was sent, and authentication errors are logged without detail.
- **Only keyrings that encrypt** (the `SAFE` list). If there is none, nothing is stored: don't add a plain-text alternative.
- **The server listens only on `127.0.0.1`,** accepts only the names `localhost` and `127.0.0.1`, and rejects any request other than GET or HEAD whose `Origin` isn't its own.
- **The content security policy (CSP) is strict:** no inline scripts or styles, and no external resources. For dynamic styles, use `element.style` from JS.
- **Headroom is reached through a socket in a private folder,** not through a port: another program could take the port and keep the key.
- **Texts go in with `textContent`,** never `innerHTML`: messages are written by the user or the AI.
- **`.env` is never uploaded.** Before each push, check what goes in.

Known limit: a malicious program running as the same user can ask the unlocked keyring for the key.

### Time and pause

`paused` and `speed` live in `game.js` and only slow the animation: whatever the server already started finishes anyway. While `paused` is on, `advance()` doesn't run, but the camera, the windows and the Person's decision keep working. No panel closes on its own or by touching the ground: the owner asked for this. The only exception, also requested, is `#ai-notice`.

### Belts

The player lays them: the owner asked for this because automatic routing made ugly detours. Each belt stores its route in `cells`. Old saves don't have it and are routed on load.

- `lay()` follows the hand but smooths it: `findPath()` makes the cells the hand passed through cheaper and turns more expensive. Letting go fixes what is laid, so an odd shape is built in stretches. Going back over the belt shortens it.
- Without `to`, a belt is half laid: it is visible and can be continued from its tip, but it isn't sent to the server. To know whether an output is connected use `isConnected()`, not `beltOf()`. A message that enters one is lost at the end; with `junk` it doesn't even enter, because for the Sorter that output doesn't exist.
- By hand, two belts never cross: they collide. `route()` only rebuilds the ones a machine cut or covered, and there it does allow crossings: moving a machine never disconnects the factory.
- Belts enter through the three cells on each side (`mouths()`), and also from the right on machines with no outputs. With a single entry per side the ugly curves came back.

### What is shown first

In every panel with a message, who writes, what they said and the reply go at the top, without scrolling. After that, only the data it already has: no “no data” rows. `ticketCard()` builds it. In a machine's window, what it holds goes before its explanation.

### Business information

It is a single text for the whole factory (`settings.business`; empty means the example one, `BUSINESS`). The `info_board` machine adds it, with no AI: it writes `Ticket.business` and the Writer reads it later. Without passing through it, the Writer doesn't know the business. The owner asked for this, so the drawing shows where that data comes from. It replaced a switch inside the Writer.

Most levels with a goal don't need that machine: there the browser sends `business_included` and the message enters with the text already set. The ones marked `board` do need it. So a factory built in the levels, or saved before this change, would stop answering in free mode. `addInfoBoard()` adds the machine just once (`hasInfoBoard` in the saved game); if it is removed later, it doesn't come back.

The Writer records `informed` on the ticket: it says what it received, not whether the reply is true.

Customers are never told “I don't have that information”: the owner asked for this. If something is missing, the Writer says it will check with the team and records `pending` (the AI signals it by starting with the word PENDIENTE; `_strip_mark()` removes it even if it lands in the middle). Stopping the case to ask the player was ruled out: too much for what it solves.

The simulated AI answers with the line about the same topic (`TOPICS`). Don't add a real search engine to it.

### Junk messages

The Sorter separates them, because it already reads every message: another AI machine would be one more call per customer. The `junk` output is optional. If it has no belt, `build()` doesn't even mention it in the instructions and everything works as before (`_with_junk()`). It only appears where the Trash bin is available: see `get outputs()` in `game.js`.

`trash_bin()` has no outputs and uses no AI: the case ends there. The list lives in the browser (`trash` in `game.js`, saved with the game, at most `TRASH_MAX`) and is shared by all Trash bins. Nothing is destroyed on its own: the owner asked for this.

It is split by reason, and the reason is the output the message came through (`reason`; in old saves `reasonOf()` works it out). A copy also shows what happened to its original (`original`, recorded by `recordReply()`): without that, there is no way to know whether destroying it leaves someone unanswered. A new output that usually goes to the Trash bin is added to `REASONS`; otherwise it falls under “Others”.

Recovering sends the message again from the Entrance, with the same ticket and `rescued`. With that mark the Sorter can't choose `junk`: otherwise the AI would contradict the person and the message would go round in circles. `interrupt()` wasn't used because the case would have to continue from the beginning, not from the Trash bin, and it would be lost on a server restart.

The machine was briefly called `trituradora`. `old-saves.js` converts that name too.

### Message limit

`limiter()` cuts spending caused by abuse: it is ordinary code and goes before the first AI. The Sorter can't do this, because recognizing junk already costs a call and a well-written message passes anyway.

The `limits` library does the counting, not our own code: **if a standard library already solves something, use it; the owner asked for this.** The count is per `day`, per machine and per customer, lives in memory and is renewed by `startDay()`. Whatever is recovered from the Trash bin passes without counting. The initial value (`QUOTA`) is in two places: `machines.py` and `game.js`.

### Who writes and what is theirs

**The message proves nothing. Identity and permissions are resolved by code, never by the AI or the text: the owner asked for this.** Even though everything is made up today, this is the base to grow on.

- `Ticket.customer` is the signed-in session. In the game the browser imitates it (`#who` and `ACCOUNTS`), so it isn't real access control: in a real service the server sets it, from the session or the channel.
- Each order has its `customer`. `_own_order()` is the only door: the number in the message only chooses among the customer's own orders. Any new machine that touches orders goes through it.
- Someone else's order and one that doesn't exist give the same result and the same reply, so numbers are never confirmed.
- `cashier()` checks it again against the data: whatever moves money doesn't trust the previous machine.
- The Filter's key includes the person. Without that, naming someone else's order blocked its owner's claim.

That the Cashier should only receive what a Person approved is advice on its card, not a rule in the code: level 2 is played without a Person.

### Repeated claims

`Ticket` belongs to a single case. What cases share goes in LangGraph's `Store` (`InMemoryStore`), one per `day`. The `day` is an identifier the browser makes up in `startDay()`: it is renewed with each batch, on stopping, and on going back to the menu.

- `cashier()` records the order before paying. It is the real protection: it works even without a Filter.
- `filter_()` saves work, it doesn't protect. It can go in two places and works out which from `Ticket.type`, with no settings:
  - **Before the Sorter** (no type yet): copies only, by customer and text. It doesn't compare by order, because asking about one and then claiming it are two cases. `repeated` goes to the Trash bin: no AI is spent that way. This was the owner's idea.
  - **On the `claim` output:** by customer and order number or, without a number, by customer and text.
- Already sorted questions, anything `rescued`, and people with no account pass without being recorded.
- If a case ends in an error, `forget()` erases its notes: nobody served it, and the customer must be able to insist. Payments are not erased.
- In a real service copies need to expire (after a few minutes, for example): today they last the whole `day`, and a second “hello” from the same person counts as a copy.
- Looking and recording go together under `_lock`. If they are split, two claims at once both get paid. In a real service a unique key in the database takes that place.

## Adding a kind of Finder

Each Finder has a `kind`, and each kind is a function that records its own data. Old saves don't have it: they are treated as `orders`.

1. `machines.py`: the data, the `find_…` function, its entry in `FINDERS`, the field in `Ticket` (`None` means it looked and found nothing) and, if the Writer uses it, `writer()` and `simulated_writer()`.
2. `server.py`: the `Literal` in `Machine.kind`.
3. `encyclopedia.js`: `KINDS` and `FIELDS`. `game.js`: `FINDING`.
4. `art.js`: `COLOR`, the stamp in `message()` and the icon in `field()`.
5. `language.js`: the texts.

Only the Person reads the customer's history. It is deliberately not passed to the Writer: it is internal information.

## Adding a machine

1. `machines.py`: the function, its entry in `TYPES` and, if it records something new, the field in `Ticket`. If it uses AI, also a version in `SIMULATED`.
2. `server.py`: add it to the `Literal` in `Machine.type`. `levels.js`: `ALL` (new ones go at the end: the levels use slices of it) and the level where it appears.
3. `game.js`: `TYPES`, the initial values of `settings.bar` (always 9 slots), the floating text in `advance()` and, if there is new data, `ticketCard()`.
4. `art.js`: its drawing in `DRAWINGS` and, if there is new data, its stamp in `message()` and its icon in `field()`.
5. `encyclopedia.js`: its page in `THINGS`, its place in `GROUPS` and the data in `FIELDS`.
6. `language.js`: all its texts in `EN`.

Each machine's time is in two places: `min` in `game.js` and `time` in `encyclopedia.js`. Change both.

An `id` is lowercase letters and underscores plus up to four digits (`cashier4`).

## Testing

The only automated checks are the two in `demo/`: the levels and the copy of the machines. The rest is tested by hand in the browser and with throwaway scripts.

To test without touching the real key or spending, use a separate server. Save it outside the repository and run it from the root with `uv run python path/to/file.py`:

```python
import sys, tempfile
sys.path.insert(0, ".")
from pathlib import Path
import keys

# Another .env and another place in the keyring: the real key stays out of it.
keys.FILE = Path(tempfile.mkdtemp()) / ".env"
keys.SERVICE = "fabrica-prueba"
keys.FILE.write_text("USE_HEADROOM=no\n")

import uvicorn
import factory.machines as machines
import factory.server as server

def forbidden(*a, **k):
    raise AssertionError("tried to use the real AI")

machines.create_model = forbidden
uvicorn.run(server.app, host="127.0.0.1", port=8125, log_level="warning")
```

What to check after a change: the tutorial from start to finish, several levels without AI (one given, one built from scratch), both languages, that a badly built factory loses, the Person (approve and reject), the E window, a console without errors, a 375 px width, and the interface size at 60% and 120%.

## Problem log

`bitacora/` is the owner's personal log, in Spanish: how each problem was found and how it was solved. **Git ignores it and it is never uploaded, neither to the repository nor to any other service** (no `git add -f`). That's why it may be missing from a fresh copy.

When a problem is solved, write it down there right away, following the format and line cap in its `README.md`. Include mistakes made by whoever is programming, not only the code's, and what is still unchecked.

## Things that already bit us

- With the tab hidden the browser doesn't draw. The simulation carries on with a `setInterval`.
- Drawing everything on every frame was slow without a graphics card. There are two canvases: `#background` (still, redrawn only if `signature` changes) and `#canvas` (what moves). Idle machines are reused already drawn.
- When dragging a machine, belts are always rebuilt from the route they had at the start (`drag.belts`). Starting from the previous step leaves every belt the machine brushes past deformed.
- The belt pathfinder (`findPath()`) allows turning in the last cell. If it has to arrive straight, with a single free cell between machines it makes odd detours.
- The ground is larger than the screen (`AREA`) and the camera is in `camera`. To go from screen to ground always use `view`. While `camera.auto` is true, the factory frames itself.
- Output names are drawn after all the machines, or the neighbor covers them.
- To simulate touches in a hidden tab, force a frame first (a screenshot is enough): otherwise the measurements are the old ones.
- `measure()` subtracts the bar's height so nothing is covered.
- The interface size uses `zoom: var(--z)`. Inside those elements, every measurement from outside (`--bottom-bar`, `vw`, `dvh`) is divided by `--z`.
- In `curl` tests the `Origin` has to match the address used, or it answers 403.
- Google answers 400, not 401, when the key is wrong: see `key_rejected()`.
- Headroom only builds addresses ending in `/v1`. For the rest, `compressor.py` goes direct.
- `InMemorySaver` and `InMemoryStore` keep everything in memory: on restart, waiting cases and the refund log are lost.

## What's missing

None of this has been started:

- Signing in with a real OpenRouter account. It was tested against an imitation.
- Playing with real OpenAI, Anthropic and Google keys. The connection was tested with made-up keys and the rest with a simulated provider.
- Automated tests for `build()` and the server's protections.
- Playing the twenty levels with real AI: they were played with simulated AI only.
- Levels that need new machines: loops on purpose (write, review, rewrite), several agents, memory across conversations, and retries.
- Real identity: today the player chooses who writes. Before using real orders, money or customers, it has to come from a session or from the channel (a WhatsApp number), and the server has to set it.
- Blocking people who send junk: when destroying a message in the Trash bin, a person can flag the sender, and on the third flag they are stopped at the Entrance, before any AI is spent. It was left for a real service: here customers are made up and players would block themselves. Flags are always set by a person, never by the AI; they expire (after 30 days, for example), the block can be undone, and the identity comes from the channel.
- A daily spending cap for the whole factory. The Limiter stops one person, not many at once or someone who changes numbers. Meanwhile, the brake is the spending limit on the provider's account.
- Offering it as a service would need a different design: users, keys per customer, spending limits, a database for waiting cases, and monitoring. The current server is not the starting point for publishing.
