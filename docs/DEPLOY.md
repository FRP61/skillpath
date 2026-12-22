# Deploying the API

Target: API on Render (free web service, Docker), database on Neon, frontend on Vercel or Netlify with `/api/*` proxied to the API

Regions: Render Frankfurt, Neon `eu-west-2` (London). The privacy notice names these two; change it if a region changes.
(so the session cookie is first-party). Nothing here runs by itself: a person starts each step.

**Status: deployed once to Render on 20 Dec 2026 and checked from outside** (see the log in `PROGRESS.md`): the image builds on Linux with Python 3.12, the Blueprint works without a card, `/health` and `/ready` answer, the cookie is `Secure`, a goal is created with a real model, a foreign origin is blocked by CORS. Not checked: the frontend proxy, Safari and Firefox, a cold start timed on the real service.

## 1. Environment variables

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon URL in asyncpg form: `postgresql+asyncpg://USER:PASSWORD@HOST/DB?ssl=require` (Neon shows `postgresql://...?sslmode=require`; add `+asyncpg`, use `ssl` instead of `sslmode`) |
| `CORS_ORIGINS` | the frontend origin, no trailing slash, no `*` |
| `SESSION_SECRET` | at least 16 characters; Render can generate it |
| `AI_MODELS` | `gemini/gemini-3.5-flash-lite,gemini/gemini-3.1-flash-lite,groq/openai/gpt-oss-120b` |
| `GEMINI_API_KEY`, `GROQ_API_KEY` | provider keys |
| `AI_TASK_HOURLY_BUDGET` | optional, default 40: how many of the hourly calls each of `roadmap`, `video_rank` and `quiz` may use (a new goal and its skills always miss the cache), so a script making goals cannot starve the tutor |
| `AI_HOURLY_BUDGET`, `AI_DAILY_BUDGET` | optional, defaults 150 and 1000: calls the app may make to AI providers per hour and per day, for everyone together; past a cap only cached answers are served (one call can make the router try several models, so this bounds our calls, not exact provider requests) |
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

## Notes from the first deploy

- Render asked for the `sync: false` values on the Blueprint page (paste them there, never in chat). It reads `render.yaml` from the branch you choose; point it at `main` once the file is merged there.
- `CORS_ORIGINS` was set to `http://localhost:5173` for the first test. Change it in the dashboard to the real frontend origin as soon as there is one.
- The free instance warns that it spins down with inactivity and can delay a request by 50 seconds or more. A scheduled ping would keep it awake, but it would use about 744 of the 750 free hours in a month; wake it by hand before a demo instead, or decide on the ping.
- Render binds the port from `PORT` (10000 here); the Dockerfile already reads it.
- Check `autoDeploy: false` in the dashboard: Render may have renamed the key (`autoDeployTrigger`).
