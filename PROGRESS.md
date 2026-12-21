# Progress

## TODO

- [x] Idea, hackathon rules research, architecture, 30-day plan, week 1 plan
- [x] Repository in the FRP61 organization, planning docs and agent instructions pushed
- [x] Kickoff: Dec 19, 18:00 Kyiv
- [ ] Form the team on Devpost
- [ ] Week 1: goal and level → AI-generated skill map (`docs/plans/2026-12-14-week1-foundation.md`)
  - [x] Task 1: repo skeleton, `.env.example`, CI
  - [x] Task 2: backend skeleton and health endpoint
  - [x] Task 3: database models, migration, repositories
  - [x] Task 4: anonymous session cookie
  - [x] Task 5: AI gateway (fallbacks, validation, retry, cache)
  - [x] Task 6: roadmap generation and goals API
  - [x] Task 7: OpenAPI contract export and CI drift check
  - [x] Task 8: frontend skeleton and typed API client (branch `feat/frontend-skeleton`)
  - [x] Task 9: design tokens and component showcase
  - [x] Task 10: goal form and session recovery
  - [x] Task 11: skill map
  - [ ] Task 12: waiting screen for a cold server, end-to-end check
  - [x] First real AI call (Gemini): works end to end, see the log entry of 2026-12-19 (AI spike)
  - [ ] Second provider (Groq key) for real fallbacks
- [ ] Week 2: lesson with video, AI tutor and quiz
- [ ] Week 3: practice, flashcards, knowledge graph
- [ ] Week 4: demo content, stability, deploy, demo video, submission on Jan 16 (Jan 17 is a reserve)

## Log

- **2026-12-19, Week 1 Task 8.** Set up the frontend, typed client and local cookie proxy.
  Generated types from the contract at `a676df5` pending its merge. Verified the proxy with a local stub.
  Deviations from the plan: shadcn/ui is initialised in Task 9, not here; README run notes wait for PR #2 (it edits README), so the commands are in AGENTS.md for now.

- **2026-12-19, Week 1 Task 9.** Design tokens, shadcn-style button/card/progress/badge (written by hand, no components.json) and the /dev/ui showcase.
  Follow-ups from review, not blocking: tokens for the card border and page background (two hard-coded hex values), guard Progress against NaN, lazy-load /dev/ui so it stays out of the main bundle.

- **2026-12-19, Week 1 Task 10.** Added the home form and navigation to the goal URL. Plan correction: create a session only on a session_required 401 and retry once to preserve progress across reloads.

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

- **2026-12-19, Week 1 Task 11.** Skill map on React Flow (`@xyflow/react`, loaded lazily in its own chunk), keyboard selection, details panel and the goal page at `/goals/:id`.
  Review fixes: the goal id is checked as a uuid on the client (a bad id shows \\Goal not found\\ and sends no request); an error in a background refetch no longer hides a loaded map; \\Retry-After\\ is shown only as a whole number of seconds; a 401 after the session retry says cookies must be allowed. Layout is safe on cycles, self-references, duplicate requires, duplicate ids and unknown ids (tests for each).
  Known gaps, not blocking: no test pins \\staleTime\\/\\efetchOnWindowFocus\\ for the roadmap query; the column order test would also pass for a global-index layout; the contract does not list 503 for the roadmap endpoint although the page handles it.

- **2026-12-21, Week 1 Task 12.** Added a non-blocking cold-start notice with retry and Vercel routing. Poll /ready instead of /health so the database must be available.
  Covered the goal-to-map flow with Vitest and mocked fetch instead of Playwright. Deployment and browser cookie checks are documented in docs/DEPLOY_FRONTEND.md.
