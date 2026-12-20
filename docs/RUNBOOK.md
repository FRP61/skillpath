# Runbook: when something goes wrong

Short answers for the person on duty (during a demo too). Services: API on Render, database on Neon, AI providers Gemini and Groq.

## Find what went wrong with one request

Every response, including an unexpected 500 (`{"detail": "internal_error"}`), has an `X-Request-ID` header, and the server logs one line per request (a 500 also gets its traceback):
`GET /health -> 200 in 3 ms request_id=...`. Ask the user (or the frontend console) for the id, then search the Render logs for it.
How long Render keeps logs on the free plan is not checked: look in the Render dashboard, and copy an important id out of the logs early.
A caller may send its own `X-Request-ID` (8-64 letters, digits, `.`, `_`, `-`) so a frontend error and a server line share an id.

## Common failures

| Symptom | Likely cause | What to do |
|---|---|---|
| First request takes about a minute | the free Render instance was asleep | wait; before a demo open `/ready` a few minutes ahead |
| `/ready` is 503 `database_unavailable` | Neon is waking up or down | wait a few seconds and retry; check the Neon dashboard |
| `503 ai_unavailable` with `Retry-After` | a provider limit, a wrong key, or the hourly AI budget is spent | wait for `Retry-After`; check the Render logs for `AI provider unavailable`; raise `AI_HOURLY_BUDGET` or `AI_DAILY_BUDGET` if a budget is the cause (`Retry-After` then says when there is room again) |
| `/ready` says `"ai": "cache_only"` | no usable AI model is configured (demo mode, or a missing key) | on purpose: only cached answers are served; otherwise set `AI_MODELS` and the keys |
| `429 rate_limited` | a student asked the tutor more than 30 times in an hour | wait for `Retry-After` |
| Browser says CORS error | `CORS_ORIGINS` does not match the frontend origin | set it to the exact origin (no trailing slash) in the Render dashboard |
| A demo question gives `503` | it was never warmed, or the data changed after warming | `docs/DEMO.md`: warm again with providers working |

## Demo mode on or off

Demo mode serves only cached answers. Set `AI_MODELS` to an empty value in the Render dashboard (keep the keys); set it back to
the model list to use AI again. Details and the check: `docs/DEMO.md`.

## A key leaked (it was pasted somewhere public, or committed)

1. Create a new key (Google AI Studio for Gemini, console.groq.com for Groq, the Google Cloud project for YouTube), then delete or
   disable the old one there. For the database, reset the password of the Neon role.
2. Put the new value in the Render dashboard and in the local `.env`. Never in chat or in a commit.
3. If it was committed: the old value stays in git history even after a fix, so step 1 is the real fix. The test
   `backend/tests/test_no_secrets.py` fails on keys in tracked files.

## The database

- **Restore:** Neon keeps a history for a limited time (on the free plan only a short window, and the number of branches is limited: check
  what your plan keeps in the Neon console). Use "Restore" or a branch from an earlier point in time, then point `DATABASE_URL` at it.
  Take a branch before any risky data change, while the plan allows it.
- **Rebuild from scratch:** `cd backend && uv run alembic upgrade head && uv run python -m app.seed`, then warm the demo cache
  (`uv run python -m app.warm`, needs working providers). Student progress is not recreated.
- **Never edit a migration that was applied anywhere:** add a new one (`AGENTS.md`, "Database").

## Deploy

See `docs/DEPLOY.md`. Nothing deploys by itself: autoDeploy is off, a person starts it.
