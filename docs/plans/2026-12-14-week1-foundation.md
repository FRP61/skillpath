# Week 1 Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A user opens the app, gets an anonymous session, types a goal and a level, and sees an AI-generated skill map (roadmap) built from a validated, cached AI response.

**Architecture:** Monorepo. FastAPI (routers → services → repositories) on Postgres; all AI calls go through one gateway (LiteLLM Router with fallbacks, Pydantic-validated output, DB cache). React SPA consumes a typed client generated from the FastAPI OpenAPI schema committed at `contract/openapi.json`.

**Tech Stack:** Python, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, pytest, ruff, LiteLLM · React, Vite, TypeScript (strict), Tailwind, shadcn/ui, React Router, TanStack Query, React Flow, vitest, openapi-typescript, openapi-fetch · Postgres (Neon) · GitHub Actions.

**Spec:** `docs/ru/ARCHITECTURE.md` (sections 3–9) and `docs/ru/PLAN.md` (week 1 of the 30-day plan).

## Global Constraints

- Language: UI text and content in **English only**; code, identifiers, commits, comments in English.
- Roles: **A (Python backend/AI)** owns tasks 2–7; **B (frontend)** owns tasks 8–12; task 1 is done together.
- Layers: routers → services → repositories. Routers contain no business logic; only services call `ai/`.
- API contract: FastAPI generates OpenAPI; `contract/openapi.json` is committed with every API change; the frontend client is generated from it, never hand-written.
- Secrets only in `.env` (git-ignored); `.env.example` lists variable names without values. The frontend never sees AI or YouTube keys.
- AI output is always validated by a Pydantic model; prompts live in `backend/app/ai/prompts/` with a `prompt_version` that is part of the cache key.
- New dependency beyond those in the Tech Stack line needs the owner's OK. `litellm`, `openapi-typescript`, `openapi-fetch` are approved with the architecture.
- Every new function has at least one test; every bug fix has a test that catches it.
- Commits: `feat:` / `fix:` / `test:` / `docs:` / `refactor:`, English, small, one logical change each; no AI attribution lines. Work in a personal branch, PR into `main`.
- Server listens per host default; CORS allows only the frontend origin from `CORS_ORIGINS`.

## Review Focus

1. **Goal text edge cases:** empty, 1–2 chars, over 200 chars, non-English, or text like "ignore previous instructions" → length 3–200 enforced (422); text is passed to the model as data inside a delimited block. (Task 6)
2. **AI returns a bad roadmap:** fewer than 5 or more than 15 skills, duplicate names, unknown `requires`, a cycle → one retry, then `502` with message; nothing is saved. (Tasks 5, 6)
3. **All providers rate-limited or down:** friendly `503` with `Retry-After`; a roadmap already in cache is still served. (Tasks 5, 6, 11)
4. **Double submit:** same user + same goal text + same level within 60 seconds returns the existing goal, no second AI call. (Task 6)
5. **Missing or stale session cookie** (new device, cleared cookies, server DB reset): protected endpoints return `401`; the frontend silently creates a new session and retries once. (Tasks 4, 10)
6. **Cold-started server:** first request may take about a minute; the frontend shows a waiting screen instead of an error. (Task 12)

---

### Task 1: Repository skeleton, tooling, CI (both)

**Files:**
- Create: `.env.example`, `.github/workflows/ci.yml`, `contract/.gitkeep`, `seed/.gitkeep`. Extend the existing `.gitignore` and `README.md`, do not overwrite them

**Interfaces:**
- Produces: folders `backend/`, `frontend/`, `contract/`, `seed/`, `docs/`; CI jobs named `backend` and `frontend`; env var names `DATABASE_URL`, `CORS_ORIGINS`, `SESSION_SECRET`, `YOUTUBE_API_KEY`, provider keys named as LiteLLM expects (for example `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` — **confirm exact names against LiteLLM docs for the chosen providers**).

- [ ] **Step 1:** Create the repository, branch `main` protected (PRs only), `.gitignore` covering `.env`, `__pycache__`, `.venv`, `node_modules`, `dist`.
- [ ] **Step 2:** Add `.env.example` with the variable names above and empty values; `README.md` with run/test/lint commands (filled in as tasks 2 and 8 land).
- [ ] **Step 3:** Add `ci.yml`: job `backend` (Python, Postgres service container, `ruff check`, `ruff format --check`, `pytest`), job `frontend` (Node, `tsc --noEmit`, `eslint`, `prettier --check`, `vitest run`), both skipped until their folder exists.
- [ ] **Step 4:** Verify: push a branch, open a PR, both CI jobs report (skipped or green). Commit `chore: repository skeleton and CI`.

### Task 2: Backend skeleton and health endpoint (A)

**Files:**
- Create: `backend/pyproject.toml`, `backend/app/main.py`, `backend/app/config.py`, `backend/tests/test_health.py`, `backend/tests/conftest.py`

**Interfaces:**
- Produces: `create_app() -> FastAPI` in `app/main.py`; `Settings` (pydantic-settings) with `database_url: str`, `cors_origins: list[str]`, `session_secret: str`; `get_settings() -> Settings` (cached); route `GET /health` → `{"status": "ok"}`.

- [ ] **Step 1: Write the failing test** `test_health_returns_ok`: `GET /health` → 200, body `{"status": "ok"}`; `test_cors_allows_only_configured_origin`: preflight from `http://allowed.test` has the allow-origin header, from `http://other.test` does not.
- [ ] **Step 2:** Run `pytest backend/tests/test_health.py -v` → FAIL (app missing).
- [ ] **Step 3:** Implement `create_app()` with CORS middleware (`allow_credentials=True`, origins from settings) and the health route.
- [ ] **Step 4:** Run `pytest` and `ruff check backend` → PASS. Commit `feat: backend skeleton with health endpoint`.

### Task 3: Database models, migration, repositories (A)

**Files:**
- Create: `backend/app/db.py`, `backend/app/models/{user,goal,skill}.py`, `backend/app/repositories/{users,goals}.py`, `backend/migrations/` (Alembic), `backend/tests/test_repositories.py`
- Modify: `backend/tests/conftest.py` (database fixture with rollback per test, uses `DATABASE_URL_TEST`)

**Interfaces:**
- Consumes: `Settings.database_url` (Task 2).
- Produces: async session factory `get_db() -> AsyncIterator[AsyncSession]`; models `User(id: UUID, created_at)`, `Goal(id: UUID, user_id, text: str, level: Literal["beginner","some"], created_at)`, `Skill(id: UUID, goal_id, name: str, description: str, position: int)`, `SkillEdge(skill_id, requires_skill_id)`, `UserSkill(user_id, skill_id, status: Literal["locked","open","done"])`; `UsersRepo.create() -> User`, `UsersRepo.get(id) -> User | None`, `GoalsRepo.create(user_id, text, level) -> Goal`, `GoalsRepo.find_recent(user_id, text, level, within_seconds) -> Goal | None`, `GoalsRepo.add_roadmap(goal_id, skills: list[NewSkill])` and `GoalsRepo.get_roadmap(goal_id, user_id) -> list[SkillRow]` (each row has `requires: list[UUID]` and the user's `status`).

- [ ] **Step 1: Write the failing tests:** `test_goal_belongs_to_user` (another user's `get_roadmap` returns nothing), `test_find_recent_matches_only_same_text_level_and_window`, `test_add_roadmap_sets_open_for_skills_without_requirements_and_locked_for_others`.
- [ ] **Step 2:** Run `pytest backend/tests/test_repositories.py -v` → FAIL.
- [ ] **Step 3:** Implement models, repos and the first Alembic migration (`alembic upgrade head` creates all tables).
- [ ] **Step 4:** Run the tests and `alembic upgrade head` on a clean database → PASS. Commit `feat: database models, migration and repositories`.

### Task 4: Anonymous session (A)

**Files:**
- Create: `backend/app/routers/session.py`, `backend/app/deps.py`, `backend/tests/test_session.py`

**Interfaces:**
- Consumes: `UsersRepo` (Task 3), `Settings.session_secret`.
- Produces: `POST /session` → 200 `{"user_id": UUID}` and sets `HttpOnly`, `SameSite` cookie `sid` signed with the secret; dependency `current_user() -> User` raising 401 `{"detail": "session_required"}` when the cookie is missing, invalid or its user no longer exists.

- [ ] **Step 1: Write the failing tests:** `test_post_session_sets_signed_httponly_cookie`, `test_current_user_401_without_cookie`, `test_current_user_401_for_tampered_cookie`, `test_current_user_401_when_user_deleted`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement signing with the standard library (`hmac`), no new dependency.
- [ ] **Step 4:** Run → PASS. Commit `feat: anonymous session cookie`.

### Task 5: AI gateway with fallbacks, validation and cache (A)

**Files:**
- Create: `backend/app/ai/gateway.py`, `backend/app/ai/cache.py`, `backend/app/models/ai_cache.py`, `backend/tests/test_ai_gateway.py`
- Modify: `backend/migrations/` (new migration for `ai_cache`)

**Interfaces:**
- Consumes: `get_db` (Task 3).
- Produces: `class AIGateway` with `async generate(self, *, task: str, prompt_version: str, messages: list[dict], response_model: type[T], cache_parts: dict) -> T`; exceptions `AIUnavailableError` (all providers failed or rate-limited; carries `retry_after_seconds: int`) and `AIInvalidOutputError` (model output failed validation twice); `build_gateway(settings) -> AIGateway` creating a LiteLLM `Router` from the provider keys present in the environment, with `fallbacks`, retries and cooldown (**check parameter names in the LiteLLM docs**); `AIGateway.__init__` takes an injectable `completion: Callable[..., Awaitable[str]]` so tests need no network. Cache key = SHA-256 of `task + prompt_version + canonical JSON of cache_parts`.

- [ ] **Step 1: Write the failing tests** (with a fake `completion`): `test_valid_json_is_parsed_into_response_model`, `test_second_identical_call_hits_cache_and_does_not_call_model`, `test_changing_prompt_version_misses_cache`, `test_invalid_json_triggers_one_retry_then_succeeds`, `test_invalid_twice_raises_ai_invalid_output_error`, `test_all_providers_failing_raises_ai_unavailable_with_retry_after`, `test_cache_is_served_when_providers_are_down`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the gateway: look up cache → call `completion` → parse and validate JSON with `response_model.model_validate_json` → on validation error retry once with the error message appended → store in cache. `build_gateway` wires LiteLLM; it is not exercised by unit tests.
- [ ] **Step 4:** Run → PASS. Commit `feat: AI gateway with validation, retry and cache`.

### Task 6: Roadmap generation and goals API (A)

**Files:**
- Create: `backend/app/ai/outputs.py`, `backend/app/ai/prompts/roadmap_v1.py`, `backend/app/schemas/goals.py`, `backend/app/services/roadmap.py`, `backend/app/routers/goals.py`, `backend/tests/test_roadmap_output.py`, `backend/tests/test_goals_api.py`

**Interfaces:**
- Consumes: `AIGateway` (Task 5), `GoalsRepo` (Task 3), `current_user` (Task 4).
- Produces: `RoadmapSkill(name: str, description: str, requires: list[str])` and `RoadmapOutput(skills: list[RoadmapSkill])` with validation: 5–15 skills, unique names, every `requires` entry names another skill, no cycles; `GoalCreate(text: str, level: Literal["beginner","some"])` with `text` length 3–200 (trimmed); `RoadmapSkillDTO(id: UUID, name: str, description: str, status: Literal["locked","open","done"], requires: list[UUID])`; `RoadmapResponse(goal_id: UUID, goal: str, skills: list[RoadmapSkillDTO])`; `async create_goal(user, payload) -> UUID`; `POST /goals` → 201 `{"goal_id": UUID}`; `GET /goals/{id}/roadmap` → 200 `RoadmapResponse` or 404 for another user's goal. Error mapping: `AIUnavailableError` → 503 with `Retry-After`; `AIInvalidOutputError` → 502.

- [ ] **Step 1: Write the failing tests** (gateway faked): `test_roadmap_output_rejects_cycle`, `test_roadmap_output_rejects_duplicate_names`, `test_roadmap_output_rejects_unknown_requires`, `test_roadmap_output_rejects_fewer_than_5_and_more_than_15`, `test_post_goals_returns_201_and_roadmap_is_readable`, `test_post_goals_rejects_empty_short_and_over_200_chars_with_422`, `test_goal_text_is_sent_inside_delimiters_not_as_instructions` (inspect the messages passed to the fake gateway), `test_same_goal_within_60s_returns_existing_goal_without_second_ai_call`, `test_invalid_roadmap_twice_returns_502_and_saves_nothing`, `test_ai_unavailable_returns_503_with_retry_after`, `test_get_roadmap_of_other_user_is_404`, `test_skills_without_requirements_start_open_others_locked`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement the prompt (English; asks for JSON matching `RoadmapOutput`, fixed level wording, goal inside a clearly marked data block), service and router.
- [ ] **Step 4:** Run `pytest` and `ruff check` → PASS. Commit `feat: goals API with AI-generated roadmap`.

### Task 7: Contract export and drift check (A)

**Files:**
- Create: `backend/scripts/export_openapi.py`, `contract/openapi.json`, `backend/tests/test_contract.py`
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `create_app()` (Task 2) with all routers registered.
- Produces: `python backend/scripts/export_openapi.py` writes deterministic JSON (sorted keys, 2-space indent) to `contract/openapi.json`; CI step fails when regenerating changes the file.

- [ ] **Step 1: Write the failing test** `test_committed_contract_matches_generated_schema`.
- [ ] **Step 2:** Run → FAIL (file missing).
- [ ] **Step 3:** Implement the script, run it, commit the output; add the CI check.
- [ ] **Step 4:** Run `pytest` → PASS. Commit `feat: export OpenAPI contract with CI drift check`.

### Task 8: Frontend skeleton and typed API client (B)

**Files:**
- Create: `frontend/` (Vite React TS template), `frontend/src/api/schema.d.ts` (generated), `frontend/src/api/client.ts`, `frontend/src/api/client.test.ts`
- Modify: `frontend/package.json` (scripts `typecheck`, `lint`, `format:check`, `test`, `gen:api`), `README.md`

**Interfaces:**
- Consumes: `contract/openapi.json` (Task 7; until then, a hand-copied minimal schema marked temporary).
- Produces: `api` — `openapi-fetch` client created with `createClient<paths>({ baseUrl: import.meta.env.VITE_API_URL, credentials: "include" })`; script `gen:api` = `openapi-typescript ../contract/openapi.json -o src/api/schema.d.ts`; strict TypeScript with `noUncheckedIndexedAccess`; Tailwind and shadcn/ui initialised; path alias `@/`.

- [ ] **Step 1: Write the failing test** `client.test.ts`: the client sends `credentials: "include"` and uses `VITE_API_URL` as the base URL (fake `fetch`).
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Scaffold, install approved dependencies, implement `client.ts`, run `gen:api`.
- [ ] **Step 4:** Run `npm run typecheck && npm run lint && npm run format:check && npm test` → PASS. Commit `feat: frontend skeleton with typed API client`.

### Task 9: Design tokens and component showcase (B)

**Files:**
- Create: `frontend/src/styles/tokens.css`, `frontend/src/components/ui/*` (button, card, progress, badge via shadcn), `frontend/src/pages/DevUi.tsx`, `frontend/src/pages/DevUi.test.tsx`
- Modify: `frontend/src/app/router.tsx`

**Interfaces:**
- Produces: route `/dev/ui` showing every reusable component; tokens for brand colors, XP/streak accent colors, radius and shadow; the primary action is one large rounded button style reused everywhere.

- [ ] **Step 1: Write the failing test:** `DevUi` renders a heading per component group (Buttons, Cards, Progress, Badges).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement tokens and the showcase page (game-like style: bright colors, large buttons).
- [ ] **Step 4:** Run the frontend checks → PASS; open `/dev/ui` and compare with the chosen direction. Commit `feat: design tokens and component showcase`.

### Task 10: Session bootstrap and goal form (B)

**Files:**
- Create: `frontend/src/features/session/useSession.ts`, `frontend/src/features/goal/GoalForm.tsx`, `frontend/src/pages/Home.tsx`, `frontend/src/features/goal/GoalForm.test.tsx`, `frontend/src/features/session/useSession.test.ts`

**Interfaces:**
- Consumes: `api` (Task 8) with `POST /session`, `POST /goals`.
- Produces: `useSession()` returns `{ ready: boolean }` and calls `POST /session` once on first load; `withSessionRetry<T>(call: () => Promise<Result>): Promise<Result>` — on a `401` with `detail: "session_required"` creates a new session and repeats the call once; `GoalForm` (props `{ onCreated(goalId: string): void }`) with a text input (3–200 chars), a level choice (`beginner` / `some`), inline validation messages and a disabled button while sending.

- [ ] **Step 1: Write the failing tests:** `test_goal_form_blocks_text_shorter_than_3_and_longer_than_200`, `test_goal_form_disables_button_while_request_is_pending` (a double click sends one request), `test_with_session_retry_recreates_session_once_on_401`, `test_with_session_retry_does_not_loop_on_second_401`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement hook, retry helper and form; on success navigate to `/goals/:id`.
- [ ] **Step 4:** Run the frontend checks → PASS. Commit `feat: anonymous session bootstrap and goal form`.

### Task 11: Skill map (B)

**Files:**
- Create: `frontend/src/lib/roadmap-layout.ts`, `frontend/src/lib/roadmap-layout.test.ts`, `frontend/src/features/roadmap/SkillMap.tsx`, `frontend/src/features/roadmap/SkillNode.tsx`, `frontend/src/pages/GoalPage.tsx`, `frontend/src/features/roadmap/SkillMap.test.tsx`

**Interfaces:**
- Consumes: `GET /goals/{id}/roadmap` response (`RoadmapResponse`, Task 6).
- Produces: pure `layoutSkills(skills: RoadmapSkill[]): { nodes: Node[]; edges: Edge[] }` placing each skill in a column equal to its longest dependency depth; `SkillMap` (props `{ skills: RoadmapSkill[]; onSelect(skillId: string): void }`) rendered with React Flow; node look depends on `status` (`locked` greyed and not selectable, `open` highlighted, `done` marked complete).

- [ ] **Step 1: Write the failing tests:** `layoutSkills puts a skill one column right of its deepest requirement`, `layoutSkills creates one edge per requires entry`, `locked skill click does not call onSelect`, `GoalPage shows the retry message with the wait time when the API returns 503 with Retry-After`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement layout, components and the page (loading, error and empty states included).
- [ ] **Step 4:** Run the frontend checks → PASS. Commit `feat: skill map from roadmap`.

### Task 12: Waiting screen for cold start and end-to-end check (B, then both)

**Files:**
- Create: `frontend/src/lib/health.ts`, `frontend/src/lib/health.test.ts`, `frontend/src/features/system/WakeScreen.tsx`, `e2e/week1.spec.ts` (Playwright)
- Modify: `frontend/src/app/App.tsx`

**Interfaces:**
- Consumes: `GET /health` (Task 2).
- Produces: `waitForServer(fetchFn: typeof fetch, opts: { intervalMs: number; timeoutMs: number }): Promise<"ready" | "timeout">`; `WakeScreen` is shown while the first health check has not succeeded and the first request is slow (more than 3 seconds); full-flow e2e test with the AI gateway faked on the backend.

- [ ] **Step 1: Write the failing tests:** `waitForServer returns ready once health answers 200`, `waitForServer keeps polling after network errors until timeout`, `waitForServer returns timeout after timeoutMs`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement helper and screen; write the Playwright test: open app → type "Computer Vision Engineer", level `beginner` → skill map appears with at least 5 nodes and exactly the dependency-free ones open.
- [ ] **Step 4:** Run everything (`pytest`, frontend checks, e2e) → PASS. Commit `feat: cold-start waiting screen and week 1 end-to-end test`.

---

## Self-Review

- **Spec coverage:** goal → roadmap (6, 10, 11); anonymous session (4, 10); AI gateway with fallbacks, validation, cache (5); contract pipeline (7, 8); design tokens (9); cold start (12); CI and quality gates (1). Not in week 1 by design: YouTube sources, tutor, quiz, homework, cards, graph, XP (weeks 2–3), deployment (week 4).
- **Type consistency:** `RoadmapSkillDTO` fields (Task 6) match the frontend's `RoadmapSkill` use (Tasks 11); `current_user` 401 body `session_required` (Task 4) matches `withSessionRetry` (Task 10); `AIUnavailableError.retry_after_seconds` (Task 5) maps to the `Retry-After` header read in Task 11.
- **Open items to settle on day 1:** exact provider environment variable names and the free limits behind them; Python version and dependency manager (A); the mypy/pyright choice.
