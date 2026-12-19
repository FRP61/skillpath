# Progress

## TODO

- [x] Idea, hackathon rules research, architecture, 30-day plan, week 1 plan
- [x] Repository in the FRP61 organization, planning docs and agent instructions pushed
- [x] Kickoff: Dec 19, 18:00 Kyiv
- [ ] Form the team on Devpost
- [ ] Week 1: goal and level → AI-generated skill map (`docs/plans/2026-12-14-week1-foundation.md`)
  - [ ] Task 1: repo skeleton, `.env.example`, CI (branch `feat/week1-skeleton`)
  - [x] Task 2: backend skeleton and health endpoint
  - [x] Task 3: database models, migration, repositories
  - [x] Task 4: anonymous session cookie
  - [x] Task 5: AI gateway (fallbacks, validation, retry, cache)
  - [x] Task 6: roadmap generation and goals API
  - [ ] Task 7: OpenAPI contract export and CI drift check
  - [ ] Tasks 8-12: frontend (role B)
  - [x] First real AI call (Gemini): works end to end, see the log entry of 2026-12-19 (AI spike)
  - [ ] Second provider (Groq key) for real fallbacks
- [ ] Week 2: lesson with video, AI tutor and quiz
- [ ] Week 3: practice, flashcards, knowledge graph
- [ ] Week 4: demo content, stability, deploy, demo video, submission by Jan 17

## Log

- **2026-12-15.** Published the planning documents, agent instructions and README. No product code yet.

- **2026-12-19, backend tasks 2-6 (10 commits on `feat/backend-ai`).**
  Done: FastAPI skeleton with `/health`; Postgres models, Alembic migrations and repositories; anonymous signed session
  cookie; AI gateway on LiteLLM with fallbacks, JSON validation with one retry, and a DB cache; `POST /goals` and
  `GET /goals/{id}/roadmap` with a validated roadmap. 82 tests pass against a real Neon test database; ruff is clean.
  Every task was reviewed by a separate reviewer before its commit.
  Problems and how they were solved:
  - *IPv6 to Neon times out on the dev machine.* asyncpg waited for every IPv6 address. Tests now resolve IPv4 only
    (`tests/conftest.py`, test-only workaround). Running the app locally against Neon may need the same.
  - *Cookie signature check crashed on non-ASCII input* (500 instead of 401). Compare bytes, not str; test added.
  - *Commit after `yield` in a FastAPI dependency runs after the response is sent.* `DbSession` uses `scope="function"`
    so data is committed before the client gets the answer.
  - *Timestamps without a time zone broke the 60 s window across sessions.* All `created_at` are `timestamptz`.
  - *LiteLLM raises its own error when every provider is cooling down.* It is mapped to 503 with `Retry-After`.
    Provider error text is never logged or chained, because it can contain API keys.
  - *A stale cache entry would block its key forever.* Cache writes now replace the entry.
  - *AI not configured gave 500.* The router is built lazily, so unconfigured AI is a 503 and cached answers still work.
  Decisions: Neon Postgres; `uv` for dependencies; models are set with `AI_MODELS` because current model names and
  free limits are not verified yet; goals are saved only after a valid AI answer.
  Frontend note (decided 2026-12-19): the contract names the skill type `RoadmapSkillDTO`; the frontend plan says
  `RoadmapSkill`. The frontend keeps its name with an alias:
  `type RoadmapSkill = components["schemas"]["RoadmapSkillDTO"]`. The backend name stays (`RoadmapSkill` is taken by
  the AI output schema).
  Open risks: DB connection is held during the AI call (pool of 15); real provider calls are untested;
  tests ran on Python 3.15 only; CI and `.env.example` belong to task 1.

- **2026-12-19, AI spike (real Gemini call through the app).**
  Goal "Computer Vision Engineer" gives a valid 10-skill roadmap in about 2-4 s; "Become a sommelier" also gives a sensible
  one; a repeat of the same goal in another case or spacing is served from the cache (0.8 s, no model call).
  Models that work on this key: `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` (set as `AI_MODELS`, in that order).
  `gemini-2.5-flash` and `-flash-lite` are in the model list but return 404 "no longer available"; `gemini-3.5-flash`
  timed out after 60 s. A burst of 15 parallel calls: `3.5-flash-lite` rate-limited 3 of 15, `3.1-flash-lite` 0 of 15.
  Takeaways: the model list endpoint is not a reliable guide, always test a model with a real call; both models share one
  key, so a second provider (Groq) is still needed for real fallbacks; the cache matters for the demo.
  Keys live only in the git-ignored `.env`.
