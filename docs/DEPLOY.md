# Deploying the API

Target: API on Render (free web service, Docker), database on Neon, frontend on Vercel or Netlify with `/api/*` proxied to the API
(so the session cookie is first-party). Nothing here runs by itself: a person starts each step.

**Status: written. The start command was run locally (migrations, server, `/health`, `/ready`, cookie flags). The Docker image was never built (Docker is not installed on the dev machine) and `render.yaml` was never run on Render.**

## 1. Environment variables

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon URL in asyncpg form: `postgresql+asyncpg://USER:PASSWORD@HOST/DB?ssl=require` (Neon shows `postgresql://...?sslmode=require`; add `+asyncpg`, use `ssl` instead of `sslmode`) |
| `CORS_ORIGINS` | the frontend origin, no trailing slash, no `*` |
| `SESSION_SECRET` | at least 16 characters; Render can generate it |
| `AI_MODELS` | `gemini/gemini-3.5-flash-lite,gemini/gemini-3.1-flash-lite,groq/openai/gpt-oss-120b` |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | provider keys |
| `YOUTUBE_API_KEY` | only needed to run `python -m app.seed` with a playlist sync |

The app refuses to start when `DATABASE_URL`, `CORS_ORIGINS` or `SESSION_SECRET` is missing.

## 2. Render

1. In Render choose "New" -> "Blueprint" and point it at this repository (`render.yaml`).
2. Type the values marked in the dashboard. Do not put them in the repository.
3. Deploy. The container runs `alembic upgrade head` and then starts the server. `/health` answers 200 as soon as the server is up (Render polls it, so it never touches the database); `/ready` answers 200 only when the database answers too (checked at most every 5 seconds).
4. Open `https://<service>.onrender.com/ready`: expect `{"status":"ok"}`.

The free plan sleeps after inactivity; the first request wakes it in about a minute (a sleeping Neon database adds a second or two).
The frontend should show a waiting screen while `/ready` does not answer 200 yet (the frontend is not built yet).

## 3. Data

The whitelist and the subtitle files load with `cd backend && uv run python -m app.seed` against the same `DATABASE_URL` (needs
`YOUTUBE_API_KEY` for the playlist sync). It is safe to run again. Run it from a computer, not from the container.

## 4. The cookie through the frontend host

Rewrite `/api/*` on the frontend host to the API (Vercel: `rewrites` in `vercel.json`, Netlify: `_redirects`), for example
`/api/:path*` -> `https://<service>.onrender.com/:path*`. The browser then talks to its own origin, so the `sid` cookie is first-party.
The API marks the cookie `Secure` when the proxy says the request was HTTPS (`X-Forwarded-Proto`). Check in Chrome, Safari and
Firefox: `POST /api/session` sets `sid`, a later request sends it back.

## 5. Before a demo

Wake the server a few minutes ahead (`curl https://<service>.onrender.com/ready`) and check that it answers `ok`.

## Unverified details

`render.yaml` uses `autoDeploy: false`; Render may have replaced it with `autoDeployTrigger: off`. Values marked `sync: false` are asked for when the Blueprint is first created. Check both in the dashboard.
