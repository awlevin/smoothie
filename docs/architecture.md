# Smoothie architecture

Status: proposal. Only `web/` exists today, as a clickable mock on fake data.

## Shape of the product

Smoothie runs on the user's Mac. One command starts a local server and opens
the UI in the browser:

```bash
uvx smoothie
```

It must run locally: reading `~/Library/Messages/chat.db` needs Full Disk Access,
and the user's chats should never pass through a server we run.

## Stack

| Layer         | Choice                                                                               | Why                                                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI            | Vite, React 19, TypeScript, Tailwind v4, Radix primitives, Motion                    | Static build, no server rendering needed. Radix gives accessible switches, checkboxes, tabs and tooltips that we style ourselves.                                           |
| UI state      | Zustand                                                                              | One small store for the 4-step flow.                                                                                                                                        |
| Engine        | Python 3.13+, FastAPI, Uvicorn                                                       | The Tinker SDK and its cookbook are Python. MLX (the future local option), Hugging Face datasets and tokenizers are Python too. One language for all ML code.               |
| Distribution  | One PyPI package, run with `uvx`                                                     | `uv` fetches Python itself, so the user needs no setup. The built UI ships inside the wheel as static files. An `npx smoothie` shim that calls `uvx` is cheap to add later. |
| Storage       | SQLite in `~/Library/Application Support/Smoothie/`                                  | Projects, sources, pairs, runs, chat history.                                                                                                                               |
| Secrets       | macOS Keychain via `keyring`                                                         | Tinker, Anthropic and OpenAI keys never touch disk in plain text.                                                                                                           |
| Live progress | Server-Sent Events                                                                   | Training steps, loss and ETA stream from the engine to the UI.                                                                                                              |
| API contract  | OpenAPI from FastAPI, TS types by `openapi-typescript`                               | One source of truth. The UI codes against `SmoothieClient`; the mock and the HTTP client both implement it.                                                                 |
| Quality       | Biome (TS lint and format), `tsc`, Vitest, Ruff, Pyright, Pytest, Playwright for E2E |                                                                                                                                                                             |

### Local server safety

The server reads private messages, so it must not trust "localhost".

- Bind to `127.0.0.1` on a random free port.
- Make a random token per launch. The CLI opens `http://127.0.0.1:<port>/#token=…`; the UI sends it on every request.
- Reject requests whose `Host` header is not `127.0.0.1:<port>` (blocks DNS rebinding).
- No CORS. The UI is same-origin.

## Repo layout

```text
smoothie/
├─ docs/architecture.md
├─ web/                        UI (built into engine/src/smoothie/static)
│  └─ src/
│     ├─ ui/                   design system: tokens, Button, Field, Switch, …
│     ├─ glass/                the smoothie glass that fills across the flow
│     ├─ screens/              ingredients, blender, blend, pour
│     ├─ api/                  SmoothieClient interface + mock client
│     ├─ mock/                 fake chats, posts, sites, pairs, replies
│     └─ state/                flow store
└─ engine/                     (next) Python package `smoothie`
   └─ src/smoothie/
      ├─ cli.py                `smoothie` command: start server, open browser
      ├─ server/               FastAPI app, auth token, SSE
      ├─ ingest/
      │  ├─ imessage.py        chat.db reader, attributedBody decoder
      │  ├─ posts.py           files, RSS, newsletter exports
      │  └─ sites.py           URL fetch, robots.txt, readability extract
      ├─ pairs/                chat → (context, reply); long-form → (brief, text)
      ├─ blenders/
      │  ├─ base.py            Blender protocol: estimate, train, sample
      │  ├─ tinker.py          Inkling-2-Mini via Tinker
      │  └─ mlx.py             (later) local Qwen on Apple silicon
      ├─ compare/              baseline prompts, few-shot picker, provider calls
      └─ store/                SQLite schema and access
```

## Data flow

1. **Ingredients.** Ingest writes raw items to SQLite. The pair builder makes
   training pairs:
   - Chats: the last N turns of a thread as context, the user's next message as
     the target. Only the user's messages are targets. Consecutive messages
     from the user merge into one target.
   - Long form: an LLM writes a sparse 8–18 word brief per piece (Jacob Posel's
     "spark" method). Pairs are (brief → text).
   - About 5% of pairs are held out. They feed the Pour screen's starter
     prompts and the "what you actually said" column.
2. **Blender.** A `Blender` gives an estimate (steps, time, cost) before the run.
3. **Blend.** The engine runs the Tinker training loop itself, so it knows each
   step's duration and the total step count. It streams `{step, total, loss,
   phase, eta}` over SSE.
4. **Pour.** Sampling from the user's model, plus baselines. Each baseline gets a
   system prompt and about 20 few-shot examples from the user's own pairs, so
   the comparison is fair.

## v1 scope

Stage 1 SFT only (LoRA rank 32, 3 epochs). Rejection sampling and the
re-train (Posel's stages 2–3) come later as an "Extra smooth" option.

## Open items

- Read Tinker's data-use terms, then write the Ingredients and Blender
  disclaimers. The mock uses neutral copy that links to the terms.
- Pin the comparison models against current per-token prices. The mock labels
  them "Claude Haiku" and "GPT mini".
- `attributedBody` decoding for messages from macOS Ventura and later.
- URL fetching policy: obey `robots.txt`, fetch only the pages the user lists,
  rate limit, keep the copy local and use it only for the user's own model.
- Check that `smoothie` is free on PyPI.
