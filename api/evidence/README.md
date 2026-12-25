# Evidence

Real model runs with live Sentry traces belong in this directory (Phase B, once `SENTRY_DSN` and `GEMINI_API_KEY` / `GROQ_API_KEY` are set).

Currently this directory contains **no real model runs**.

`evidence/fixtures/` holds clearly labelled local test fixtures produced by the Pydantic AI `FunctionModel` stub against the real in-memory SQLite database so the UI and replay mode can be verified offline in Phase A. Fixture runs carry `"source": "test_fixture"` and are never presented as real model runs.
