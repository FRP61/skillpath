# Architecture

A short description of what is built. The original design discussion, in Russian, is in
[ru/ARCHITECTURE.md](ru/ARCHITECTURE.md). Endpoints are listed in [API.md](API.md).

## Parts

```
browser ──► frontend (React + Vite, Vercel) ──/api──► backend (FastAPI, Render) ──► PostgreSQL (Neon)
   │                                                     │
   └──► official YouTube player                          ├──► AI gateway (LiteLLM) ──► Gemini / Groq
                                                         └──► YouTube Data API (course playlists)
```

The website proxies `/api/*` to the API, so the session cookie is first-party. The frontend's API client is generated from
`contract/openapi.json`, and CI fails when they differ.

## Backend layers

**routers → services → repositories.** Routers only check input and call a service. Services hold the rules (unlocking,
XP, spaced repetition) and are the only code that calls AI. Queries live in repositories, apart from a few direct reads
and locks.

## AI gateway

Every model call goes through `backend/app/ai/gateway.py`:

1. Look in the database cache (the key includes the prompt version and the input).
2. Check the hourly, daily and per-task budgets.
3. Call the first configured model, falling back to the next.
4. Validate the JSON against a Pydantic schema, then cache it.

With no model configured the app serves cached answers only (demo mode).

## A lesson, step by step

1. **Video.** The server shortlists up to 40 lectures of the whitelist by title, course and subtitle words. The model ranks
   them by number, or says that none fits.
2. **Tutor.** The server finds the subtitle excerpts that match the question, each with the one after it. The model answers
   and names excerpt numbers; the server turns them into timestamps.
3. **Quiz.** The model writes questions from excerpts. The server mixes the options, keeps the key, and pays XP once per
   question. Passing opens the skills that depend on this one.
4. **Review.** A missed question becomes a card that comes back after 12 hours; generated cards can be reviewed at
   once. A known card moves on to 3, 7, 14 and then 30 days.

## Data

| Group | Tables hold |
|---|---|
| Students | anonymous users, goals, skills and their prerequisites, progress, XP events |
| Courses | whitelisted sources, videos, subtitle segments, the video chosen for a skill |
| Checks | level tests, placements, quizzes and answers, flashcards and reviews, practice tasks, passports |
| Operations | AI cache, AI call log for budgets, tutor question count |

Schema changes are Alembic migrations in `backend/migrations/`, applied when the server starts.
