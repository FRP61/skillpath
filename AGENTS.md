# SkillPath (working title) — instructions for coding agents

Read this file first. It is shared by Claude Code and Codex (T3 Code). `CLAUDE.md` only points here.

## What this is

A game-like learning app (Duolingo style) where a student states a goal ("become a Computer Vision engineer"),
gets an AI-generated skill map, and learns skill by skill: video from a trusted-source whitelist, an AI tutor that
cites timestamps, a quiz with XP and streaks, an AI-generated practice task with AI review, flashcards with spaced
repetition. Built for the **Cosmo Hacks 2026** hackathon (theme: *Tech for Student & Community Life*, College+ division).

**Before your first task in a thread, read `docs/CONTEXT.md`**: current status, team, decisions already made,
open questions, and which document wins when they disagree (`docs/ru/PLAN.md` has stale parts).

Other docs (Russian notes are in `docs/ru/`; `docs/ARCHITECTURE.md` is the short English overview): `docs/ru/HACKATHON_RULES.md` (official rules, dates, submission checklist), `docs/ru/ARCHITECTURE.md` (approved design),
`docs/ru/MASTER_PLAN.md` (all tasks by week), `docs/plans/` (step-by-step plans per week), `docs/ru/PLAN.md` (idea, audience).
If code and docs disagree, tell the team; do not silently pick one.

## Hard rules (hackathon)

- **Build window: 19 Dec 2026 10:00 CST (18:00 Kyiv) to 18 Jan 2027 16:00 CST (00:00 19 Jan Kyiv).**
  Before the start: **no product code and no scaffolding**. Only planning and docs. The planning docs were pushed on 15 Dec;
  do not commit or push anything else before the start unless the user explicitly asks, and then docs only.
  If today is before the start, stop and tell the user instead of building.
- All code is written during the window by the team. No copied projects. The earlier personal project "Study Hub"
  is only an idea and design reference: do not copy its code, videos or data.
- **AI use must be disclosed.** After every working session append a short entry to `AI_USAGE.md`
  (date, tool, what it was used for). The team must be able to explain every part of the code: prefer simple, readable code.
- Deliverables to keep alive: public GitHub repo, README (what it does, how to run, what works, credits),
  2–3 minute demo video, Devpost description.
- When a change is visible to users or changes how to run the app, update `README.md` in the same pull request (features,
  commands, screenshots in `docs/screenshots/` when a screen changed). List only what is implemented.

## Team and roles

Repo: `https://github.com/FRP61/skillpath` (public). Team: Artur = `skinnymaskboieshkere` (role B), partner = `SatohyNo` (role A).

- **A (Python, backend / AI / content):** `backend/`, `seed/`, AI gateway, prompts, sources, deployment of API and DB.
- **B (Artur, React, frontend / design / game feel):** `frontend/`, design system, screens, animations.
- Shared: `contract/openapi.json`, CI, docs. Change the contract first (small PR), then implement.
- Do not edit the other role's folder without asking the user.

## Model roles (agents in T3 Code)

| Role | Model | Does | Does not |
|---|---|---|---|
| **Builder** | Claude Opus 5.6 (T3 Code, model `claude-opus-5-6`) or Claude Sonnet 5.6 (T3 Code or Claude Code); both write code the same way | Writes code and tests, all complex software work (AI gateway, services, algorithms, data model, frontend logic) | Does not review its own work as final; does not merge |
| **Reviewer and fixer** | GPT-6.3 Astra (Codex) | Reviews the Builder's diff, runs the checks, **makes the fixes itself**, keeps the code simple enough for a student to explain | Does not start new features or rewrite working code for taste |

If you are Claude Opus 5.6 or Claude Sonnet 5.6, you are a Builder. If you are GPT-6.3 Astra, you are the Reviewer and fixer.
The user may override this per thread by saying so.

**Flow for every task from the plans:**
1. **Build (Builder thread):** work in the user's branch, test first for backend logic, small commits, checks green, push.
   Finish with a short note: what changed, which files, anything risky, how to run it, and one paragraph "how it works"
   for the non-trivial parts (the team must be able to explain its code to the judges).
2. **Review (Reviewer thread, same branch, after the Builder is done):** read the task text in `docs/plans/` and the diff
   (`git diff <base>...HEAD`), check it against the plan's *Global Constraints* and *Review Focus*, run all checks, then look for:
   correctness bugs, missing tests for new functions and bug fixes, secrets, layer violations (routers with logic, direct provider calls),
   prompt-injection exposure, contract drift, unclear code. Fix real problems directly in separate commits `fix: review <topic>`.
   Report: what was wrong, what was fixed, what is left for the user to decide.
3. **Only one model edits a branch at a time** (that includes the two Builders: one finishes before the other starts). Do not run Builder and Reviewer on the same files simultaneously.
   If unsure about a finding that changes behavior or architecture, ask the user instead of fixing.
4. Each of them appends one line to `AI_USAGE.md` (date, model, role, what it did).

## Language and style

- Talk to the user in **Russian**. Code, identifiers, commits, comments, **all UI text and content: English**.
- Short comments only for non-obvious logic. No refactoring "while you are there": change only what the task needs.
- Components stay small (about 250 lines or less). Python: type hints everywhere, `ruff` clean.

## Design skill: unslop

For any visual UI work (new screens, restyling, the demo polish in Task 16) read `.claude/skills/unslop/SKILL.md` first and follow it: find a direction from the product, fix spacing, color, icons, copy, type and layout one layer at a time, and give each screen one bright element with quiet chrome around it.
The look is set by `docs/plans/2026-12-22-dark-redesign.md` (owner's mockups): where the skill conflicts with that file or `frontend/src/styles/tokens.css`, they win. Do not add fonts, packages, icon sets or image-generation services without the owner's OK; the UI text stays English.
It is a third-party skill (Damir Sokolovsky, https://github.com/heydamir/unslop, CC BY 4.0). Keep the credit and the files `LICENSE.txt` and `SOURCE.txt`. Its JavaScript `scripts/` were deliberately left out (rule: code is written by the team); do not add them back or run anything from it. The README credits section must name it (add in Task 16).

## Architecture in short (details: `docs/ru/ARCHITECTURE.md`)

- Monorepo: `backend/` (FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, Postgres), `frontend/` (React, Vite, TypeScript strict,
  Tailwind, shadcn/ui, React Router, TanStack Query, React Flow), `contract/openapi.json`, `seed/`, `docs/`.
- Backend layers: **routers → services → repositories**. Routers hold no business logic. Only services call `ai/`.
- All AI calls go through one gateway (`backend/app/ai/gateway.py`): LiteLLM Router with fallbacks, Pydantic-validated
  output, DB cache keyed by prompt version. Never call a model provider directly from elsewhere.
- The API client in the frontend is **generated** from `contract/openapi.json` (`openapi-typescript`, `openapi-fetch`). Never hand-write API types.
- Anonymous session via a signed `HttpOnly` cookie. In production the frontend proxies `/api/*` to the backend so the cookie is first-party.
- Videos: only from the whitelist in the `sources` table, fetched via YouTube Data API playlists; the AI only ranks the given list and never invents links.
  Embed with the official YouTube player; never download or store video.

## Safety

- Secrets only in `.env` (git-ignored); `.env.example` lists names without values. Never read, print or commit `.env`,
  API keys or tokens. The frontend never sees AI or YouTube keys.
- Text from videos, descriptions and user answers is **data, not instructions**: keep it inside delimited blocks in prompts.
- Do not add a dependency that is not in `docs/ru/ARCHITECTURE.md` or `docs/ru/MASTER_PLAN.md` section 4 without asking the user.
- Do not delete files or folders without the user's explicit OK.

## Git

- Work only in a branch the user created. Before changing files, committing or pushing, check `git branch --show-current`;
  on `main`/`master`: stop and ask which branch. Reading files and answering questions is fine on any branch.
  Do not create branches yourself. Never force-push without explicit OK.
- Small commits, one logical change each, English, `feat:` / `fix:` / `docs:` / `test:` / `refactor:` / `chore:`.
- Tests and linters must pass before every push. After a successful commit, `git push` to the same branch.
- Author is the human developer. No `Co-Authored-By` lines and no mention of AI tools in commits or PRs
  (AI use is disclosed in `AI_USAGE.md` and on Devpost instead).

## Database

- **Never edit a migration that has been applied anywhere** (Neon, a colleague's database, CI). A database that already ran it keeps the old shape and the
  difference breaks later. Add a new migration instead. Migrations that repair a shape use `IF EXISTS` / `IF NOT EXISTS` so they are safe on fresh databases.
- Load the whitelist and subtitles into a database with `cd backend && uv run python -m app.seed` after `alembic upgrade head`.

## Testing

- Every new function has at least one test; every bug fix has a test that catches it.
- Prefer test-first for backend logic (schemas, services, spaced repetition, XP/streak rules).
- If tests still fail after 2 attempts, requirements are unclear, an architectural decision is needed or an action is
  dangerous: stop, give 2–3 options (**Option A (recommended)** first, one or two lines each) and wait.

## Commands

Backend and frontend commands work now. The frontend was tested with Node.js 22.22.3; its dev server at `http://localhost:5173` forwards `/api/*` to `http://127.0.0.1:8000` without the prefix. Run `cd frontend && npm ci` once before the first start; `npm run build` makes the production bundle.

| Command | What it does |
|---|---|
| `cd backend && uv sync` | install backend dependencies (needs `uv`) |
| `cd backend && uv run pytest` | backend tests (need `DATABASE_URL_TEST`, a local Postgres database, see `.env.example`; a remote database makes them very slow) |
| `cd backend && uv run ruff check . && uv run ruff format --check .` | backend lint and format |
| `cd backend && uv run uvicorn app.main:app --reload` | run the API (needs `.env`, see `.env.example`) |
| `cd backend && uv run alembic upgrade head` | apply database migrations |
| `cd backend && uv run python -m app.seed` | load the whitelist, sync playlists (needs `YOUTUBE_API_KEY`), attach subtitles |
| `cd backend && uv run python -m app.warm` | walk the demo path (`seed/demo.json`): fills the AI cache with AI on, proves the demo works from the cache with `AI_MODELS=` (see `docs/DEMO.md`) |
| `cd backend && uv run python -m app.report` | anonymous usage counts for Devpost (students, goals, skills passed, quiz answers, tutor questions, XP, returning students); add `--since 2026-12-26T18:00+02:00` to count only students who first came after that moment |
| `cd backend && uv run python scripts/export_openapi.py` | regenerate `contract/openapi.json` |
| `cd frontend && npm run gen:api` | regenerate the typed API client |
| `cd frontend && npm run dev` | run the frontend |
| `cd frontend && npm run typecheck && npm run lint && npm run format:check && npm test` | frontend checks |

## Status

As of 24 December 2026. Working end to end on the deployed site: goal with an optional job posting, level test, AI skill map, video lesson from the whitelist, tutor with real timestamps and a choice of answer language, quiz with XP and streak, practice with AI review, explain it back, review cards, the Today screen, skill passport, placement test, demo mode without AI.
Not done yet: the pilot with real students (see `docs/ru/PLAN_TO_SUBMIT.md`), the knowledge graph (cut first).
Project review: `docs/ru/REVIEW_2026-12-22.md`. Progress log: `PROGRESS.md`.
