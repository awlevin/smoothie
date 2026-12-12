# Smoothie

Train your own AI that writes like you. Pick writing you love, choose a model,
blend, and taste the result next to Claude and ChatGPT. No ML knowledge needed.

Status: the engine reads Messages, builds training pairs, trains on Tinker and
serves the UI. Texts are the only source of your own writing so far; posts and
sites come next. See [docs/architecture.md](docs/architecture.md).

## Run it on your own texts

You need [uv](https://docs.astral.sh/uv/), a [Tinker](https://thinkingmachines.ai/tinker/)
key, and Full Disk Access for your terminal (System Settings > Privacy & Security),
so Smoothie can read Messages.

```bash
pnpm install
pnpm build:engine
```

```bash
cd engine && uv run smoothie
```

It opens the UI in your browser. Nothing leaves your Mac until you press
Start blending; then your pairs go to Tinker.

## Develop

The clickable mock, on invented data:

```bash
pnpm dev
```

The UI against the real engine, with hot reload:

```bash
pnpm dev:live
```

Both open on http://127.0.0.1:5317.

## Checks

```bash
pnpm check
```

Runs Biome, TypeScript and Vitest for `web/`, and Ruff, Pyright and Pytest for `engine/`.

## Credits

Smoothie's training method follows the one Jacob Posel published with his Inkling-2-Mini
tweet writer: [model and methodology](https://huggingface.co/poseljacob/Inkling-2-Mini-tweet-v5),
[dataset](https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5).
Both are MIT licensed. See [docs/architecture.md](docs/architecture.md#credits).
