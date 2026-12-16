# Factory

A game for learning [LangGraph](https://langchain-ai.github.io/langgraph/) by building, inspired by Factorio. You put together a factory that serves a shop's customers: machines do the work, belts connect them, and messages travel from one to the next. Whatever you draw really runs as a LangGraph graph.

![A factory at work](docs/screenshot.jpg)

| In the game | In LangGraph |
|---|---|
| Machine | Node |
| Belt | Edge |
| Machine with two outputs | Conditional edge |
| Message with its stamps | State |
| Person who approves | `interrupt()` |

## Getting started

You need [uv](https://docs.astral.sh/uv/getting-started/installation/), which also installs the right version of Python (3.13).

```bash
git clone https://github.com/Nico-Bernaola/fabrica-langgraph.git
cd fabrica-langgraph
uv run python -m factory
```

Then open http://localhost:8123

**Try it in your browser, with nothing to install:** https://nico-bernaola.github.io/fabrica-langgraph/ (simulated AI only).

**You don't need an API key to try it:** start with “Tutorial”, or choose “Play without AI” or “Sandbox”.

The game is in Spanish and English. Switch languages in the menu or in Settings.

## Modes

- **Tutorial:** you build your first factory step by step, with simulated AI. If you haven't started the levels, your factory comes with you to level 2.
- **Play:** 20 levels and a free mode, with real AI. Each level teaches one thing: looking up data, asking a person, stopping copies, fixing a broken factory, spending less AI. It needs a key from your AI provider and spends tokens.
- **Play without AI:** the same levels with simulated AI. It shares its progress with “Play”.
- **Sandbox:** every machine, no goals, and random customers. It starts with simulated AI; switch to yours at the top.

The first time you choose real AI, the game explains the costs, the risks and the terms. If no AI is connected, it takes you to connect one. You can read the terms again in Settings.

## Controls

| Control | What it does |
|---|---|
| E | See all machines, or close the open window |
| 1 to 9 | Take a machine from the bar |
| Click | Place a machine, or open one already there |
| Drag | Move a machine, or lay a belt from its arrow. If you let go before it arrives, it stays there: drag its tip to make it longer or shorter |
| Q | Drop the machine in hand, or copy the one you point at |
| Wheel | Zoom in or out |
| Drag the ground, or W A S D | Move the camera |
| C | Center the factory |
| Hold right click | Remove a machine or a belt |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Alt+click | See a machine's page |

To read what each customer says, click the Entrance. To read what they received, click the Truck. You can also click a message while it travels.

Each case shows a ticket number, who is writing, and whether it is a question or a claim.

Change the size of buttons and windows in **Settings → Interface size**.

## What the Finder can look up

Click a Finder you have already placed to choose its kind. To look up two things, put two in a row.

| Kind | What it needs | What it writes down |
|---|---|---|
| Orders | A 4-digit number in the message, for an order that belongs to the writer | Product, price and delivery |
| Stock | A product name | Units and price |
| Shipping | A city | Days and cost |
| Customers | Who is writing | Purchases and refunds |

## Who owns each order

In the free modes you choose who is writing, next to the message. That imitates a signed-in session: the game knows who it is from there, never from what the text says. Each customer can only see and claim **their own** orders. Someone else's order gets the same answer as one that doesn't exist, even if the message swears to be the owner. Ordinary code checks this, not the AI.

The Cashier checks it again before paying, but it can't tell whether a claim is a trick. It's best if it only receives what a Person approved.

## Controlling time

At the bottom are pause, play, ×2, ×3 and ×4. The space bar pauses and resumes. While paused you can open machines, read messages and decide calmly. No case expires: the Person waits as long as needed.

## Repeated claims

- **The Cashier pays each order only once,** even if the same claim arrives several times. Click it to see the refund log.
- **The Filter** splits what is new from what is repeated. It can go in two places, or in both:
  - **First of all**, with “repeated” going to a Trash bin: it stops copies (the same text from the same person) before any AI is spent.
  - **On the Sorter's “claim” output**, with “repeated” going to the Writer: it spots the same order even if the words change.

Whatever you recover from the Trash bin always goes through. So do messages with no account: there's no way to know whether they come from the same person.

The log starts from zero with each batch of messages, when you stop the factory, or when you go back to the menu. Messages you write one by one share the log.

## Message limit

Recognizing a junk message already costs an AI call, and a well-written one can pass for a customer. The **Limiter** stops people who write too much before anything is spent: it lets through a few messages per person per day, and the rest leave through “over limit”.

It goes right after the Entrance. Connect “over limit” to a Trash bin. Click it to choose how many messages it allows: 1, 3, 5 or 10. Messages you write count for the person you chose; to start over, use “Start a new day”.

The counting is done by [`limits`](https://limits.readthedocs.org), a library widely used for this.

## Junk messages

The Sorter can set aside ads, scams and gibberish. Connect its “junk” output to a **Trash bin**: it keeps them without replying and without spending tokens on an answer. Without that belt, they go on as questions. Both are available in free mode and in the sandbox.

The AI can get it wrong, so nothing is destroyed on its own. The orange number on the Trash bin says how many messages are left to review. Click it to see them grouped by reason (repeated, junk, over the limit) and decide:

- **Recover:** it goes back to the Entrance with the same ticket, and no machine sends it back for the same reason.
- **Destroy:** it is deleted for good.

Each copy says what happened to its original. If the original already got a reply, you can destroy the copy without leaving anyone unanswered.

It keeps the last 50 in your browser, even if you close the game.

## What the AI knows about the business

The **Info board** machine adds a text to each message with what anyone may know about your business: opening hours, shipping, payments, products. It uses no AI and doesn't reply: it gives the Writer context. It goes anywhere before the Writer, and you click it to edit the text. If a message doesn't pass through it, the Writer doesn't know the business. There is a single text, even if you place several.

It is available in free mode and in the sandbox. Most levels don't need it: there the Writer already has the text, and you edit it there. For data that changes often, such as stock, use a Finder.

If something is missing, the AI tells the customer it will check with the team, and the case is marked as **pending**: someone has to reply. Add the missing detail to the text for next time. This reduces made-up answers but doesn't remove them: anything important, such as paying, is always decided by code. With real AI, the text is sent to your provider: don't put keys or private data in it.

## Connecting your AI

**The simplest way:** in **Settings**, choose “Connect with OpenRouter”, sign in and accept. There is no key to copy. Calls are paid from your account's balance, and the key it creates comes with a suggested cap of 5 dollars, which you can change or revoke in OpenRouter.

If you already have a key, choose the provider and paste it:

| Provider | Model if you don't choose one |
|---|---|
| OpenAI | `gpt-6-luna` |
| OpenRouter | `openai/gpt-6-luna` |
| Anthropic | `claude-haiku-5-5` |
| Google | `gemini-3.5-flash-lite` |
| Other | You type the address and the model. Any OpenAI-compatible service works, or an AI on your own computer such as Ollama |

The key is checked with a minimal request, which spends a few tokens, and is stored encrypted in your system's keyring. It doesn't stay in the browser or in the project folder.

You can also use a `.env` file (copy `.env.example`), but there it is **not encrypted**. Git ignores it: never upload it.

The keyring doesn't protect you from a malicious program already running as your user: it could ask for the key while your session is open.

## Headroom (optional)

If you have [Headroom](https://pypi.org/project/headroom-ai/) installed, AI calls go through it to spend fewer tokens. If not, the game talks to the provider directly. With Google and with a local AI it always talks directly. Turn it off with `USE_HEADROOM=no` in `.env`.

## Limitations

- It only runs on your computer. **Don't publish it on the internet as it is:** it has no users, no spending control, and no database.
- With real AI it has only been played using an OpenAI-compatible service. The connection to OpenAI, Anthropic and Google was checked, but nobody has played with a real key yet. OpenRouter sign-in was tested against an imitation, not a real account.
- Orders and refunds are made up. No money moves.
- It was tested on Linux with GNOME and in Claude's built-in browser (Chromium). It hasn't been tested on macOS or Windows.

## Developing further

Read [AGENTS.md](AGENTS.md): it explains how the project is built, which security rules must not be broken, how to add a machine and what is missing.

The Overpass and Overpass Mono fonts have their licenses in `factory/web/fonts/`.
