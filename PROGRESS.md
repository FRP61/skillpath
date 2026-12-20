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
- [ ] Week 2: lesson with video, AI tutor and quiz (plan: `docs/plans/2026-12-19-week2-sources-videos.md`)
  - [x] W2-T1 to T6 (backend): sources, videos and transcript tables, WebVTT parser, seed loader, YouTube playlist client with
    quota cache, AI video suggestion from the whitelist, lesson endpoint
  - [x] Tutor backend (E7): transcript retrieval, `POST /skills/{id}/tutor` with server-side timestamps, hourly limit
  - [x] Quiz and XP backend (E8): quiz generation, answers, XP, skill completion and unlocking, retry, progress (level and streak)
  - [ ] First trial deploy (hello deploy with the cookie through the `/api` proxy)
  - [ ] Content: source whitelist and playlists (team decision), YouTube API key, Groq key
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

- **2026-12-19, week 2 backend (tasks W2-T1 to T6, branch `feat/sources-videos`).**
  Done: tables for sources, videos, transcript segments and the chosen video per skill; WebVTT/SRT parser with chunking;
  `python -m app.seed` loader (offline, idempotent); YouTube playlist client (key in a header, batches of 50) and a source sync
  that spends quota only when data is older than 24 h; `POST /skills/{id}/videos/suggest` and `PUT /skills/{id}/video`;
  `GET /skills/{id}/lesson`. 175 tests pass, every task was reviewed before its commit.
  Decision: the tutor will use only transcripts we load from open-licence courses; a timestamp is shown only when a
  transcript segment backs it (`docs/plans/2026-12-19-week2-sources-videos.md`).
  Problems and how they were solved:
  - *`litellm` loads `.env` itself*, so tests could see a real API key (it even appeared in a failing test's output). Tests now
    blank all provider keys in `tests/conftest.py`; no key was committed.
  - *`youtube_id` was used in a file path* (path traversal in the seed loader). It must match the 11-character id pattern.
  - *A re-seed would make an unavailable video embeddable again.* The seed keeps the YouTube check's value.
  - *A shared video jumped between sources on every sync.* A video stays with the source that registered it.
  - *A long playlist was silently cut and its tail marked unavailable.* Now it fails with a clear error.
  - *ORM identity map returned stale rows after an upsert* (`SkillVideosRepo.get`). It now reads fresh data.
  - *BSD sed has no `\b`*, so a rename silently did nothing; the reviewer caught it. Use Python for refactors.
  Open risks: no real source whitelist or YouTube key yet (the client is tested on mocked responses only); tests need an
  otherwise empty `videos` table in the test database; `list_candidates` shows the same first 40 videos for every skill.

- **2026-12-20, tutor backend and local test database.**
  Done: keyword retrieval over transcript chunks; `POST /skills/{id}/tutor` (question 3-500 characters, answer validated by
  Pydantic, the model returns excerpt numbers and the server maps them to real timestamps, markers that point nowhere are
  removed, `from_source` is true only when a citation is backed by the transcript); limit of 30 answered questions per user per
  hour with 429 and `Retry-After`. Only who and when is stored, not the question text. 203 tests pass.
  Problems and how they were solved:
  - *Tests against the remote Neon database became extremely slow and hung* (the database waited for the client while the client
    waited for the database, so packets were lost on the way). Tests now run on a local Postgres 17 (6 s for the whole suite, same
    setup as CI). Neon stays for the running app.
  - *Killing a pytest run mid-way left a source and its videos in the shared database*, and the next runs refused to start. Do not
    kill pytest; if it happens, delete the rows with key `test-%` in `sources`.
  - *A stuck `brew install` from 12 days ago held the Homebrew lock* and blocked the Postgres install; I stopped that process.
  - *Review found that the cache key ignored the excerpts*, so an old answer could point at text the model never saw; the key now
    includes a fingerprint of the excerpts.
  - *Parallel questions could pass the hourly limit check together.* A per-user advisory lock now serialises them.
  - *The marker cleanup damaged code like `arr[0]`.* Only standalone `[n]` markers are touched.
  - *Retrieval ignored "CV", "AI" and plurals.* Words of 2+ characters and a crude plural rule are used now.
  Open risks: failed AI answers do not count against the limit (a user can trigger many invalid-output retries); `from_source`
  trusts the model's `sources` list; the tutor is untested on a real transcript and a real model.

- **2026-12-20, keys, first source candidates, tutor language.**
  Keys: YouTube Data API key created in the team's Google Cloud project through the embedded browser (the user signed in
  themself) and restricted to the YouTube Data API; Groq key from the console. Both went into `.env` through secret windows, never
  through chat. Checked with real calls: the YouTube key reads a video; Groq `gpt-oss-120b` and `gpt-oss-20b` give valid
  roadmaps in 1-2 s (a Qwen model failed our schema check, so it is not used). A real fallback was tested: a retired Gemini model
  first, the answer came from Groq in 1.9 s. `AI_MODELS` is now Gemini 3.5 flash-lite, Gemini 3.1 flash-lite, Groq gpt-oss-120b.
  Source candidates (found through the YouTube API, licence and subtitles checked on the course pages): CS50P and CS50 AI are
  CC BY-NC-SA 4.0 with official SRT/TXT subtitles per lecture (checked for week 0 of CS50P), so they can carry timestamps;
  MIT OCW courses (18.06SC, 6.801, 6.7960) are CC BY-NC-SA by the site footer link but have no timestamped transcripts (PDF only or
  none), so they are video-only lessons. Playlist ids: CS50P `PLhQjrBD2T3817j24-GogXmWqO5Q5vYy0V`, CS50 AI
  `PLhQjrBD2T381PopUTYtMSstgk-hsTGkVm`, MIT 18.06SC `PL221E2BBF13BECF6C`, MIT 6.7960 `PLUl4u3cNGP63URZnh5iqBzDTDYPUTQT-8`, MIT 6.801
  `PLUl4u3cNGP63pfpS1gV5P9tDxxL_e4W8O`.
  Tutor answer language: optional `language` field (12 codes from an allowlist, default English); quotes stay in the video's
  language. Review found that marker cleanup missed markers glued to Chinese text; only ASCII-digit markers are handled now.
  Done after that: `seed/sources.json` has the five sources; `python -m app.seed` syncs their playlists through the YouTube API
  (140 videos in one run) and attaches subtitles; 17 official CS50 subtitle files (CS50P 0-9, CS50 AI 0-6) are in
  `seed/transcripts`, each checked against its video's length; CS50P has English subtitles only (no translations found).
  Retrieval on a real lecture works (a question about convolution points at minute 58 of the neural networks lecture).
  Open: nothing is loaded into the Neon database yet (the run used a local database).

- **2026-12-20, quiz, XP and progress (backend).**
  Done: `POST /skills/{id}/quiz` (3-5 questions, multiple choice and true/false, correct answers hidden until answered, timestamps from
  the transcript); `POST /quizzes/{id}/answer` (first answer counts, +10 XP for a correct one, +50 XP and `done` for passing with at
  least 60%, dependent skills open once all their requirements are done); `POST /quizzes/{id}/retry` for a finished failed quiz;
  `GET /me/progress?tz=` (XP, level = xp // 100 + 1, streak in the student's time zone). XP rules: `docs/plans/2026-12-20-week2-quiz-xp.md`.
  281 tests pass. Problems found by review and fixed:
  - *True/false answers were matched by position*, so a model that listed False first flipped the right answer. They are matched by
    their text now (True/False or Yes/No), anything else is rejected and retried.
  - *XP could be farmed* with retry plus switching video (a new quiz paid the same questions again). Quiz XP is keyed by skill and
    question number.
  - *Two parallel last answers both saw an unfinished quiz*, so the skill stayed open forever. Answers of one student are serialised
    with an advisory lock; a test fails without it.
  - *A locked skill could be passed*, skipping prerequisites. A quiz needs an open or done skill (409 `skill_locked`).
  - *A quiz made for one video stayed after the student switched video.* Before any answer a new quiz is made for the new video;
    after the first answer the quiz stays and the response names its `video_id`.
  Open: failed AI answers do not count toward the tutor limit; short-answer questions and AI review wait for the homework work;
  quiz quality on a real model is untested.

- **2026-12-20, Neon loaded, real end-to-end check.**
  Migrations and the seed were run against the Neon database (28 s): 5 sources, 140 videos, 17 subtitle files (4277 chunks). Then a
  full run on real models and a real lecture (CS50 AI, neural networks): a goal gives 9 skills in 6.5 s; the tutor, asked about image
  convolution with the answer language Ukrainian, answered in 4.3 s and cited minute 58 of the lecture with the real quote; the quiz
  had 3 questions in 4.1 s with a real timestamp. The model sometimes writes a combined marker like `[1, 2]`; the cleanup only
  handles single `[n]` markers, so the frontend should treat `[1, 2]` as a citation of both.
  Problem found by that run: *Neon still had the first draft of migration 0004* (`tutor_messages.question NOT NULL`), because I had
  edited an applied migration. New migration 0007 repairs the shape (idempotent, with a test); the rule "never edit an applied
  migration" is now in `AGENTS.md`. Neon and a fresh database have identical schemas (compared table by table).
  Leftovers from my killed test runs (a `test-` source and a user) were removed from Neon.

- **2026-12-20, deploy preparation (branch `feat/deploy-prep`).**
  `/health` answers at once without the database (a platform polls it); `/ready` checks the database with a 4 s timeout and a 5 s
  cache, with typed answers in the contract; the session cookie is `Secure` behind a proxy that sends `X-Forwarded-Proto: https`;
  `backend/Dockerfile`, `.dockerignore`, `render.yaml`, `docs/DEPLOY.md`. The start command (migrations plus server) was run locally.
  Review fixed a design flaw: a health check that used the database would have kept Neon awake and made Render see a sleeping
  database as a sick service. Not done: the image was never built (no Docker here), nothing ran on Render, the frontend waiting
  screen is the frontend's job.

- **2026-12-20, first deploy on Render.**
  Google Cloud Run needed a bank card, so it was dropped; Render's free web service needs none. The Blueprint (`render.yaml`, branch
  `feat/deploy-prep`) created the service `skillpath-api` in Frankfurt; the image built on Linux with Python 3.12 (so `uv sync --locked`
  works there), the container started and answered `/health` 200 and `/ready` 200 (Neon in London reachable). Checked from outside:
  `POST /session` sets the cookie with `Secure`; `POST /goals` with a real model returned 10 skills in 11.5 s; a call without a cookie is
  401; a CORS preflight from a foreign origin gets no allow header. The test user was deleted by its id. Service address:
  `https://skillpath-api-i14c.onrender.com`. Open: `CORS_ORIGINS` is a placeholder until the frontend has an address; the frontend `/api`
  proxy and Safari/Firefox are untested; cold start of the free instance is about a minute by Render's own warning.
  I also installed `gcloud`, then signed out and revoked its login when Cloud Run was dropped.

- **2026-12-20, demo mode without AI (branch `feat/demo-mode`).**
  `python -m app.warm` walks the demo path (`seed/demo.json`, guide in `docs/DEMO.md`): with AI on it fills the shared cache, with
  `AI_MODELS=` empty it proves the whole path is served from the cache. Verified on real models: warm-up, then the same path with AI
  off passed with no provider call; a question that was never warmed fails clearly with `503 ai_unavailable`. `/ready` has an `ai`
  field (`live` or `cache_only`). Review found and I fixed: the warm-up skipped the skill that opens after a quiz (it now passes each
  quiz and follows the unlocked skills, and fails if it cannot reach as many as asked); a changed video list would have broken
  the first step (video suggestion now falls back to the candidates in their own order when AI is unavailable); `ai_is_configured`
  could say `live` for a config that `build_router` rejects; the command ran on import. Open: `live` means configured, not healthy;
  the tutor and quiz cache keys depend on the chosen video and the subtitles, so do not reseed after warming.

- **2026-12-20, reliability (branch `feat/reliability`).**
  Every response has an `X-Request-ID` (an unexpected 500 too: a JSON `internal_error` inside the CORS layer, traceback in the log) and
  each request is logged with its id, status and time; a shared hourly and daily budget of calls to the AI router (150 and 1000 by
  default, counted in the database, cache hits are free, `Retry-After` says when there is room again); an automatic scan of tracked
  files for keys, tokens and database URLs with passwords; `docs/RUNBOOK.md`. Review found and I fixed: the secret scan missed
  OpenRouter, OpenAI-project, Anthropic and GitHub tokens, short database passwords and filled-in `.env.example` values; a `%0A` in
  the path could forge a log line; an unhandled 500 had no request id and no CORS headers; a failed budget record would have lost a
  paid AI answer; the budget check took an extra database connection (pool is now 10 + 20 and the check reuses the request's
  connection); no daily cap. Open: the budget is a soft cap (parallel requests can overshoot a little); the numbers 150 and 1000
  are guesses until the real provider limits are measured; Neon restore and Render log retention on the free plans are unverified.
