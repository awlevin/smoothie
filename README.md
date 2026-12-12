# Smoothie

Train your own AI that writes like you. Pick writing you love, choose a model,
blend, and taste the result next to Claude and ChatGPT. No ML knowledge needed.

Status: clickable mock of the four screens, on fake data. No real training yet.
See [docs/architecture.md](docs/architecture.md) for the stack and plan.

## Run the mock

```bash
pnpm install
pnpm dev
```

Open http://127.0.0.1:5317.

## Checks

```bash
pnpm check
```

Runs Biome, TypeScript and Vitest.

## Credits

Smoothie's training method follows the one Jacob Posel published with his Inkling-2-Mini
tweet writer: [model and methodology](https://huggingface.co/poseljacob/Inkling-2-Mini-tweet-v5),
[dataset](https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5).
Both are MIT licensed. See [docs/architecture.md](docs/architecture.md#credits).
