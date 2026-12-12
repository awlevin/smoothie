# Smoothie agent rules

## Git

- Commit early and often. Push often. Only we work on this repo, so treat it as a big experiment.
- Work on `main` unless a change needs its own branch.

## Personal data

- NEVER commit real personal examples or data in code, fixtures, tests, docs or commit messages.
  That includes real messages, emails, posts, names, phone numbers, addresses and API keys.
- All sample data is invented. Keep it in `web/src/mock/` (later, engine fixtures) and keep it
  obviously fake.
- When testing with real data (your own chat.db, inbox, posts), keep it out of the repo. Check
  `git status` before every commit.

## Checks

- Run `pnpm check` before you commit. It runs Biome, TypeScript and Vitest for `web/`,
  and Ruff, Pyright and Pytest for `engine/`.
