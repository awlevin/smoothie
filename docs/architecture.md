# Smoothie architecture

Status: proposal. Only `web/` exists today, as a clickable mock on fake data.

## Goal

Natural writing that doesn't read like AI. The goal stays flexible. An early
test: can you tell the model's writing from your own? A base of varied human
writing gives a natural voice; your own writing, from as many places as
possible (texts, email, posts, notes, site copy), makes it more yours. Which
mixes work best is an open question: see [experiments.md](experiments.md).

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
| Engine        | Python 3.13+, FastAPI, Uvicorn                                                       | The Tinker SDK and its cookbook are Python. So are Hugging Face datasets and tokenizers, and Posel's scripts we build on. One language for all ML code.                     |
| Distribution  | One PyPI package, run with `uvx`                                                     | `uv` fetches Python itself, so the user needs no setup. The built UI ships inside the wheel as static files. An `npx smoothie` shim that calls `uvx` is cheap to add later. |
| Storage       | SQLite in `~/Library/Application Support/Smoothie/`                                  | Projects, sources, pairs, runs, chat history.                                                                                                                               |
| Secrets       | macOS Keychain via `keyring`                                                         | Tinker, Anthropic and OpenAI keys never touch disk in plain text.                                                                                                           |
| Live progress | Server-Sent Events                                                                   | Training steps, loss and ETA stream from the engine to the UI.                                                                                                              |
| API contract  | OpenAPI from FastAPI, TS types by `openapi-typescript`                               | One source of truth. The UI codes against `SmoothieClient`; the mock and the HTTP client both implement it.                                                                 |
| Quality       | Biome (TS lint and format), `tsc`, Vitest, Ruff, Pyright, Pytest, Playwright for E2E |                                                                                                                                                                             |

### Local server safety

The server reads private messages, so it must not trust "localhost".

- Bind to `127.0.0.1` on a random free port.
- Make a random token per launch. The CLI opens `http://127.0.0.1:<port>/#token=…`; the UI keeps it in `sessionStorage`, takes it out of the address bar, and sends it as `Authorization: Bearer` on every request. Blend progress streams over `fetch`, not `EventSource`, so the token stays in a header.
- Dev (`pnpm dev:live`): the engine runs API-only on port 5318 and writes its token to `dev-token` in its data folder; Vite's proxy adds it.
- Reject requests whose `Host` header is not `127.0.0.1:<port>` (blocks DNS rebinding).
- No CORS. The UI is same-origin.

## Repo layout

```text
smoothie/
├─ docs/                       architecture, experiments
├─ scripts/dev-live.mjs        engine + Vite together
├─ web/                        UI (built into engine/src/smoothie/static)
│  └─ src/
│     ├─ ui/                   design system: tokens, Button, Field, Switch, …
│     ├─ glass/                the smoothie glass that fills across the flow
│     ├─ screens/              ingredients, blender, blend, pour
│     ├─ api/                  SmoothieClient: http-client (engine), mock-client
│     ├─ mock/                 invented chats, posts, sites, pairs, replies
│     └─ state/                flow store, blend runner
└─ engine/                     Python package `smoothie`
   ├─ src/smoothie/
   │  ├─ cli.py                `smoothie`: start server, open browser (`--dev`, `--no-open`)
   │  ├─ paths.py              data folder, Messages path (env overrides for demos)
   │  ├─ keys.py               API keys in the macOS Keychain
   │  ├─ ingest/
   │  │  ├─ imessage.py        read-only chat.db reader
   │  │  └─ typedstream.py     attributedBody text decoder
   │  ├─ scrub.py              emails, phone numbers, links → placeholders
   │  ├─ pairs.py              chats → (thread, your reply); hold-out split
   │  ├─ seed.py               base sets, pinned by revision and SHA-256
   │  ├─ recipe.py             gather pairs from the user's picks
   │  ├─ prompts.py            system prompts per mode (chat, spark)
   │  ├─ blenders/tinker.py    LoRA SFT and sampling on Inkling-2-Mini
   │  ├─ store.py              SQLite: blends, model paths; local copy of each run's pairs
   │  └─ server/               FastAPI app (token, Host check), blend runner, SSE
   └─ tests/                   invented chat.db, fake Tinker service
```

Not built yet: posts and site ingest, long-form briefs, comparison models
(Claude, GPT), "Extra smooth" (stages 2–3), experiments.

## Data flow

1. **Ingredients.** The base set is on by default. Ingest writes the user's raw
   items to SQLite. The pair builder makes training pairs:
   - Chats: the last N turns of a thread as context, the user's next message as
     the target. Only the user's messages are targets. Consecutive messages
     from the user merge into one target.
   - Long form: an LLM writes a sparse 8–18 word brief per piece (Jacob Posel's
     "spark" method). Pairs are (brief → text).
   - Each prompt carries a mode tag (chat reply or brief), so one model learns
     both registers without mixing them.
   - Drop pairs that teach nothing: one-word replies, reactions, bare links,
     attachments. Dedupe.
   - Before any upload, replace phone numbers, emails, addresses and other
     people's names with placeholders.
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

## Feedback loop

The Pour screen doubles as an evaluation and a data source.

- **Real or Smoothie.** Show a held-out real answer next to the Smoothie's
  answer to the same prompt. The user picks the real one. The fool rate is our
  headline metric, judged by the one person who knows the voice best.
- **Which model is which.** Blind mode across the Smoothie and baselines (built
  in the mock).
- **Pick the best draft.** Show several Smoothie drafts. The user's picks become
  the winners for "Extra smooth" (Posel's stages 2–3), in place of or next to
  the detector ensemble.

## Open items

- Tinker data use (read Dec 2026): the terms say they do not train on customer
  content, but they allow human review, set no retention period, and offer no
  zero-retention option. Free-tier terms are not published. Update the
  Ingredients and Blender disclaimers to match.
- Tinker cost: Inkling-2-Mini training is about $0.75 per million tokens (an
  inference from Thinking Machines' charts, not a listed rate). A 3,000-pair,
  3-epoch run is about 2M tokens, so about $1.50. Confirm on the pricing page
  and measure real step times before showing an ETA.
- Pin the comparison models against current per-token prices. The mock labels
  them "Claude Haiku" and "GPT mini".
- Real step times. The UI guesses 8 s a step until a run reports real ones.
- Live Pour compares the Smoothie with the same model before blending.
  Claude and GPT columns need their own keys and calls.
- URL fetching policy: obey `robots.txt`, fetch only the pages the user lists,
  rate limit, keep the copy local and use it only for the user's own model.
- Check that `smoothie` is free on PyPI.
- Privacy red-team: test that a Smoothie can't be made to recite training data.
  Fine-tuned models memorize their small datasets far more than pre-trained
  models memorize any one document. Each pair is seen every epoch, and loss
  falls on those exact tokens. Training loss covers only the user's replies, not
  the other people's context lines, so the replies carry the most risk. Scrubbing
  removes emails, phones and links, but not names, places or plans written as words.
  - Canaries: plant invented secrets ("my gate code is 4417") in 1, 3 and 10
    copies, train, then measure exposure (Carlini et al., "The Secret Sharer").
  - Prefix attack: prompt with the opening of a training reply (and of a held-out
    reply as control). Count verbatim or near-verbatim completions.
  - Membership inference: compare the model's loss on training replies against
    held-out ones. A wide gap means it memorized.
  - Run each at 1, 2 and 3 epochs and at several LoRA ranks. Report the results
    on the Pour screen before anyone shares a model.
  - Mitigations to test: fewer epochs, dedupe, scrub names and addresses (NER),
    and never let a Smoothie leave the user's account.

## Credits

Smoothie's training method follows Jacob Posel's Inkling-2-Mini tweet writer:
sparse briefs ("sparks"), LoRA SFT on Tinker, then rejection sampling with a
voice gate, a detector ensemble and a logic gate.

- Model, methodology and scripts:
  [poseljacob/Inkling-2-Mini-tweet-v5](https://huggingface.co/poseljacob/Inkling-2-Mini-tweet-v5)
  ([METHODOLOGY.md](https://huggingface.co/poseljacob/Inkling-2-Mini-tweet-v5/blob/main/METHODOLOGY.md)), MIT.
- Dataset:
  [poseljacob/tweet-human-vs-ai-v5](https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5), MIT.

When we port any of his code (for example the voice gate or training scripts),
keep his copyright notice and the MIT text in `THIRD_PARTY_NOTICES.md`.
