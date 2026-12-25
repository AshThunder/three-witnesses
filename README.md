# Three Witnesses

Live demo: https://three-witnesses.vercel.app (replay mode is the default and needs no API key)

Source: https://github.com/AshThunder/three-witnesses

Compare three accounts of a single AI agent run inside one Sentry distributed trace:

1. **Agent said** — structured claims in the model's final report (`gen_ai.invoke_agent`, `gen_ai.chat`).
2. **Tool returned** — arguments and return payloads from tool executions (`gen_ai.execute_tool`).
3. **Database shows** — actual SQLAlchemy queries against a per-run in-memory SQLite database (`db` spans) plus the before/after row diff.

A manual `witness.check` span marks each claim as `backed`, `contradicted`, `unbacked`, or `unclaimed_change`.

## Quick start (local, no API keys required)

```bash
# 1. Backend
cd api
uv venv .venv --python 3.13
uv pip install --python .venv/bin/python -r requirements.txt
PYTHONPATH=. .venv/bin/uvicorn app.main:app --port 8000

# 2. Frontend (separate terminal)
cd web
pnpm install
pnpm dev
```

Open `http://localhost:3000`. Replay mode is the default and needs no API key.

## Deployment

One Vercel project serves both halves with [Vercel Services](https://vercel.com/docs/services): `web/` (Next.js) and `api/` (FastAPI as a Python function). `vercel.json` routes `/api/*` to the backend and everything else to the frontend, so the browser talks to one origin. Because the backend service root is `api/`, the recorded runs it replays are bundled from `api/evidence/`, a copy of the top level of `evidence/` and `evidence/fixtures/`. If you change a recorded run, copy it to both places.

## Architecture

- `api/` — FastAPI backend, Pydantic AI agent, SQLAlchemy per-run SQLite database, Checker v1 (tool-only) and v2 (DB diff), SSE event stream, Sentry Python SDK 3.x.
- `web/` — Next.js App Router frontend, witness ledger table, before/after comparison, Sentry Next.js SDK 11.x with trace propagation.
- `evidence/` — Real model runs with live Sentry traces; `evidence/fixtures/` holds clearly labelled local stub runs.

## Environment variables

Copy `.env.example` to `.env.local`. Sentry is a clean no-op when `SENTRY_DSN` is unset. Live model runs require `GEMINI_API_KEY` or `GROQ_API_KEY`.

## Tests

```bash
cd api && PYTHONPATH=. .venv/bin/pytest -v
cd web && pnpm typecheck && pnpm build
```

## Credits

Fonts, all under the SIL Open Font License 1.1 and self-hosted through `next/font`:

- **Literata** (TypeTogether), headings and quoted agent reports.
- **IBM Plex Sans** (IBM Corp.), body text and controls.
- **IBM Plex Mono** (IBM Corp.), tool output, database diffs and other data.

Icons: **Lucide** (ISC License; portions from Feather, MIT License), via `lucide-react`. The ledger mark in the header is an inline SVG drawn for this project.

Full list, including library licenses: `CREDITS.md`.
