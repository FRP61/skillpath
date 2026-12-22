# SkillPath (working title)

A game-like learning app for students: pick a goal, get a skill map, and learn it one skill at a time.

Built for [Cosmo Hacks 2026](https://cosmohacks.devpost.com/), theme **Tech for Student & Community Life**, College+ division.

> **Status (Dec 22, 2026)** — Students can go from a learning goal to a video lesson, a tutor and a quiz, then return to the updated skill map.
> Flashcards and AI-reviewed practice tasks are built on the backend; their screens are not built yet. See [Progress and what is left](#progress-and-what-is-left).
> Planning documents were prepared before the event. All code is written during the official build window,
> Dec 19, 2026 to Jan 18, 2027 (see the git history).

## The problem

Students often want to get good at something their curriculum does not teach, such as computer vision.
There are thousands of videos and courses, but no clear order, no practice tied to what they just watched,
and usually no mentor to ask.

## The idea

1. **Set a goal**, for example "become a Computer Vision engineer".
2. **Get a skill map**: the skills you need, in the order to learn them.
3. **Learn a skill** from a video picked from a whitelist of trusted sources, with an AI tutor next to it.
4. **Check yourself** with a short quiz, earn XP and keep a streak.
5. **Practice right away** on a task for that skill and get an AI review of your answer.
6. **Remember it** with flashcards and spaced repetition.

## Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui, React Flow
- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2, PostgreSQL
- **AI:** several providers behind one gateway (LiteLLM) with fallbacks and caching
- **Video:** YouTube Data API and the official embedded player, nothing is downloaded

## Team

| Member | Role |
|---|---|
| [@skinnymaskboieshkere](https://github.com/skinnymaskboieshkere) | Frontend, design, game experience |
| [@SatohyNo](https://github.com/SatohyNo) | Backend, AI, content |

## Documents

| File | What is inside |
|---|---|
| [docs/CONTEXT.md](docs/CONTEXT.md) | Start here: status, decisions, open questions, day 1 checklist |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Approved technical design (in Russian) |
| [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md) | All tasks for the 30 days (in Russian) |
| [docs/plans/](docs/plans/) | Step-by-step implementation plans, week by week |
| [docs/PLAN.md](docs/PLAN.md) | Product idea, audience, competitors; early draft (in Russian) |
| [docs/HACKATHON_RULES.md](docs/HACKATHON_RULES.md) | Hackathon rules, dates and submission checklist (in Russian) |
| [AGENTS.md](AGENTS.md) | Instructions for the coding assistants we use |
| [AI_USAGE.md](AI_USAGE.md) | Which AI tools we used and for what |

## Prior work and disclosure

The idea grew out of a personal study app one of us built earlier ([study-hub](https://github.com/skinnymaskboieshkere/study-hub)).
No code, videos or data from it are used here. AI tools are used for planning and development; see [AI_USAGE.md](AI_USAGE.md).

## Credits

- **Design skill:** [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  Our coding assistants follow it for UI work; the copy in `.claude/skills/unslop/` leaves out its scripts.
- **Font:** [Onest](https://github.com/simpals/onest) by The Onest Project Authors, [SIL Open Font License 1.1](https://openfontlicense.org/).
- **Falcon pictures** (`frontend/public/art/`) were generated with an AI image generator.

## What works now

- **Guest access.** Continue without signing up. The first goal starts a session tied to a browser cookie.
- **Skill map.** Enter a goal and choose a starting level. AI generates a map showing which skills are open, locked or complete.
- **Lessons.** Open a skill to watch an embedded YouTube video from a whitelisted course. The lesson shows the source and licence and lets you choose another available video.
- **Tutor.** Ask a question about the lesson. When the answer cites a transcript excerpt, click its timestamp to jump to that moment. Answers without a source have no timestamps.
- **Quiz and progress.** Answer questions and read the explanations. Correct answers and passing a skill earn XP. Passing marks the skill complete and opens any skills whose prerequisites are now met. The streak counts consecutive days with XP.

**Built on the backend, no screen yet** — spaced-repetition flashcards (`POST /skills/{id}/cards`, `GET /review/today`, `POST /review/{card_id}`)
and a practice task with an AI review per criterion (`POST /skills/{id}/homework`, `POST /homework/{id}/submit`).

## Progress and what is left

Day 4 of 30 (build window: Dec 19, 2026 to Jan 18, 2027). Feature freeze Jan 13, video Jan 14-15, submit Jan 16.

### Done

| Area | Who | What |
|---|---|---|
| Frontend | @skinnymaskboieshkere | Typed API client generated from `contract/openapi.json`, dark design system, guest entry, goal form with session recovery and a waking-up screen, skill map, lesson page with the video player and tutor chat that jumps to cited timestamps, quiz with XP, level and streak |
| Backend core | @SatohyNo | Anonymous signed-cookie session, one AI gateway (Gemini and Groq with fallback, validated output, shared cache, hourly and daily budget), goals and roadmap API, OpenAPI contract |
| Content and learning | @SatohyNo | Whitelist of 5 open courses (CS50, MIT OpenCourseWare; 140 videos, 17 official subtitle files), video suggestion where the AI only ranks the list, tutor with keyword retrieval where the server turns excerpt numbers into real timestamps, quiz with XP rules, skill unlocking, locked-skill checks |
| Reliability | @SatohyNo | Request ids, `/health` and `/ready`, demo mode that runs from the cache without any AI (`python -m app.warm`), secret scan test, runbook, Docker and Render deployment of the API |
| Extras (backend only) | @SatohyNo | Flashcards with intervals of 1, 3, 7, 14 and 30 days, practice task with a per-criterion AI review, `practice_done` on the map, anonymous usage report (`python -m app.report`) |
| Quality | both | About 400 backend tests (run with a local Postgres), Ruff, frontend type check, lint and tests, GitHub Actions, AI use logged in [AI_USAGE.md](AI_USAGE.md) |

### Left

1. **Merge and deploy.** The backend branches wait in a chain of open pull requests; merge them into `main`, then point Render at `main`.
   Deploy the frontend to Vercel ([docs/DEPLOY_FRONTEND.md](docs/DEPLOY_FRONTEND.md)) and put its address into `CORS_ORIGINS` on Render. Check the session cookie in Chrome, Firefox and Safari.
2. **Screens for the two extras** (frontend, optional): review round for flashcards, practice task page with the review. Run `npm run gen:api` first.
3. **Pilot with 5-10 real students** ([docs/SURVEY.md](docs/SURVEY.md)): one quote and one real number for the video and the Devpost text. Nobody outside the team has used it yet.
4. **Content:** more computer-vision sources on the whitelist, subtitles for more videos.
5. **Demo:** fill the AI cache once with `python -m app.warm`, record the 2-3 minute video (it must start with the division statement), finish the Devpost text from [docs/DEVPOST.md](docs/DEVPOST.md), add both teammates to the Devpost project.
6. **Cut first if time runs out:** knowledge graph, flashcards and practice screens.


## How to run

Neon shows a URL like `postgresql://...?sslmode=require`. Write it as `postgresql+asyncpg://...?ssl=require`
(add `+asyncpg`, and `ssl` instead of `sslmode`), otherwise the app cannot connect.

Backend (needs [uv](https://docs.astral.sh/uv/) and a Postgres database, for example a free Neon project):

```bash
cp .env.example .env          # fill in DATABASE_URL, CORS_ORIGINS, SESSION_SECRET, AI_MODELS and a provider key
cd backend
uv sync
uv run alembic upgrade head   # create the tables
uv run uvicorn app.main:app --reload
```

Checks (the tests need `DATABASE_URL_TEST`, a separate database):

```bash
cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest
```

After changing the API, regenerate the contract the frontend uses: `cd backend && uv run python scripts/export_openapi.py`.
The full command list is in [AGENTS.md](AGENTS.md).
