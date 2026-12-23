# SkillPath

**Name a goal, get a skill map, and learn it one skill at a time, with an AI tutor that points to the minute of the lecture it is quoting.**

**Live:** [skillpath-lyart-beta.vercel.app](https://skillpath-lyart-beta.vercel.app/) (the free server sleeps, so the first request can take about a minute)

SkillPath is a game-like learning app for students who want to get good at something their own program does not teach,
or to get ready for a job they want. You type a goal such as *Computer Vision Engineer*, get a map of the skills you
need, watch open university lectures, ask questions about them, and pass a short quiz to unlock the next skill.

**Starting from a job or internship:** paste the text of the posting with your goal, and the map follows the skills it
asks for, with the same lectures and quizzes. This works in the API today; the field on the site is not built yet.

> Built for [Cosmo Hacks 2026](https://cosmohacks.devpost.com/), theme **Tech for Student & Community Life**, College+ division
> (team of 2). Work in progress: nobody outside the team has tried it yet.

## Contents

- [Project Overview](#project-overview)
- [Main Features](#main-features)
- [Courses](#courses)
- [Screenshots](#screenshots)
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Getting Started](#getting-started)
- [Development Team & Contributions](#development-team--contributions)
- [Hackathon](#hackathon)
- [Progress and Plan](#progress-and-plan)
- [Further Documentation](#further-documentation)

## Project Overview

There are thousands of free videos and courses, but no clear order, no practice tied to what you just watched, and
usually no mentor to ask at 2 a.m. SkillPath joins these into one loop:

1. **Set a goal.** Choose a starting level, and optionally paste a job posting (API only for now). No account is needed.
2. **See the map.** AI builds the skills in order, with what depends on what. Locked skills open as you pass quizzes.
3. **Learn a skill.** A lecture from a whitelist of open courses plays on the page. The AI only picks from that list; it never invents links.
4. **Ask.** The tutor answers about the lecture. Where the lecture has subtitles it cites them: click a timestamp and the player jumps there.
5. **Check yourself.** A quiz gives XP, a streak, and unlocks the next skills.

## Main Features

This list contains only what is implemented.

### Skill map and lessons
- A skill map generated from your goal, with prerequisites, progress and locked skills.
- Lectures from 17 open courses of MIT, Yale, Stanford and Harvard ([the list](#courses)), with the author and licence shown.
- You can pick another video for a skill. The official YouTube player loads in privacy-enhanced mode only when you select Play or a timestamp in the tutor or quiz. The app never downloads videos.

### AI tutor, quiz and progress
- **Tutor answers with timestamps** for lectures that have subtitles (281 of the 441 videos). The model only names which excerpt it used; the server turns that number into the real time, so a timestamp cannot be invented.
- **Quiz** with 3-5 questions, explanations and a link to the moment in the lecture; a failed quiz can be retried.
- **XP, level and a day streak.** Each question pays XP once.
- The tutor answers in your browser's language (12 supported, otherwise English).

### Built on the backend, screens not built yet
These work through the API and are tested; the app has no buttons for them yet.

| Feature | What the student gets |
|---|---|
| **Map from a job posting** | Paste a job or internship posting with your goal, and the skills follow what it asks for. Only a hash of the posting is stored |
| **Explain it back** | Describe a skill in your own words: what you got right, what is missing, and the minute of the lecture that covers it |
| **Mistake to review card** | The first wrong quiz answer becomes a card that returns the next day |
| **Skill passport** | A secret link you can share that shows only skills proven by a quiz or practice; revocable at any time |
| **Level test before the map** | Eight questions on your goal measure the starting level instead of asking for it; it can be retaken with new questions |
| **Skip what you know** | Two questions per skill; get both right and it is marked done, without XP |
| **Practice with AI review** | A small task for the skill, reviewed against each acceptance criterion |
| **Flashcards** | Spaced repetition after 1, 3, 7, 14 and 30 days |
| **Today** | Streak, cards due and the next skill in one request |

### Running it safely
- One AI gateway with fallback between Gemini and Groq models, validated output, a shared cache, hourly, daily and per-task budgets, and a cap on requests in flight.
- **Demo mode:** the demo path is warmed into the cache, so it works even when the AI providers are down.
- Anonymous signed-cookie sessions, a **Delete my data** button, [privacy notice](frontend/public/privacy.html) and [terms](frontend/public/terms.html).
- The app can be added to a phone home screen or the Mac Dock.

## Courses

17 courses and 441 videos, all under Creative Commons BY-NC-SA. Videos play in the official YouTube player.

| Field | Courses |
|---|---|
| Computer vision, AI and machine learning | MIT 6.801 Machine Vision, MIT 6.7960 Deep Learning, Stanford CS229, CS50 AI |
| Programming, algorithms and databases | CS50 Python, CS50 SQL, Stanford CS106A, MIT 6.006 |
| Mathematics and statistics | MIT 18.06SC Linear Algebra, MIT 18.650 Statistics |
| Economics and finance | MIT 14.01 Microeconomics, Yale Game Theory, Yale Financial Theory |
| Biology | MIT 7.016, Yale Evolution, Ecology and Behavior |
| Psychology | MIT 9.00SC, Yale Introduction to Psychology |

Almost all CS50 and MIT lectures come with official subtitles, so answers can point to a minute. The Yale and Stanford lectures
have none with timestamps, so the tutor and quiz work for them without one. Goals outside these fields still get a skill
map, but no fitting video.

## Screenshots

Taken from a local run with real models and the course data. The screens are the current ones; they will be updated as the app changes.

| | |
|---|---|
| ![Home](docs/screenshots/01-home.jpg) <br> **1. Start** as a guest, no account | ![Goal](docs/screenshots/02-goal.jpg) <br> **2. Goal** and starting level |
| ![Skill map](docs/screenshots/03-map.jpg) <br> **3. Skill map** with prerequisites | ![Lesson](docs/screenshots/04-lesson.jpg) <br> **4. Lesson** from an open course |
| ![Tutor](docs/screenshots/05-tutor.jpg) <br> **5. Tutor** citing the minute of the lecture | ![Quiz](docs/screenshots/06-quiz.jpg) <br> **6. Quiz** feedback and XP |

<p align="center">
  <img src="docs/screenshots/07-mobile.jpg" alt="Skill map on a phone" width="300"><br>
  <b>7. Mobile layout</b>
</p>

## Architecture & Tech Stack

```
browser ──► frontend (React + Vite, Vercel) ──/api──► backend (FastAPI, Render) ──► PostgreSQL (Neon)
   │                                                     │
   └──► official YouTube player                          ├──► AI gateway (LiteLLM) ──► Gemini / Groq
                                                         └──► YouTube Data API (course playlists)
```

| Part | Folder | Stack |
|---|---|---|
| Frontend | `frontend/` | React 19, TypeScript, Vite, Tailwind, React Router, TanStack Query, React Flow, typed client generated from the API contract |
| Backend | `backend/` | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, LiteLLM, routers → services → repositories |
| Contract | `contract/` | `openapi.json`; CI checks that the client matches it |
| Content | `seed/` | Course whitelist, official subtitles, demo path |

Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (in Russian). Deployment: [docs/DEPLOY.md](docs/DEPLOY.md), [docs/DEPLOY_FRONTEND.md](docs/DEPLOY_FRONTEND.md).

## Getting Started

You need [uv](https://docs.astral.sh/uv/), Node.js 22 and a PostgreSQL database (a free Neon project works).
Neon shows a URL like `postgresql://...?sslmode=require`; write it as `postgresql+asyncpg://...?ssl=require`
(add `+asyncpg`, and `ssl` instead of `sslmode`), otherwise the app cannot connect.

```bash
cp .env.example .env          # DATABASE_URL, CORS_ORIGINS, SESSION_SECRET, AI_MODELS and provider keys
cd backend
uv sync
uv run alembic upgrade head   # create the tables
uv run python -m app.seed     # load the courses and subtitles (needs YOUTUBE_API_KEY)
uv run uvicorn app.main:app --reload
```

```bash
cd frontend
npm ci
npm run dev                   # http://localhost:5173, forwards /api to the backend
```

Without AI keys the app serves only cached answers, so fill the cache once with keys first (`uv run python -m app.warm`, see [docs/DEMO.md](docs/DEMO.md)).

Checks (backend tests need `DATABASE_URL_TEST`, a separate local database):

```bash
cd backend && uv run ruff check . && uv run ruff format --check . && uv run pytest
cd frontend && npm run typecheck && npm run lint && npm run format:check && npm test
```

The full command list is in [AGENTS.md](AGENTS.md). Keep real keys in `.env` only and never commit them.

## Development Team & Contributions

The contributions come from the Git history. Both members use AI coding assistants (see [AI_USAGE.md](AI_USAGE.md));
the commits are counted for the member who made them.

**[@SatohyNo](https://github.com/SatohyNo) — Backend, AI and content**
- Database, anonymous sessions, the AI gateway with budgets and demo mode, the API contract.
- Course whitelist, subtitles, video suggestion, the tutor with real timestamps, quiz, XP and unlocking.
- Flashcards, practice review, account deletion, deployment of the API, CI and audit fixes.

**[@skinnymaskboieshkere](https://github.com/skinnymaskboieshkere) — Frontend, design and game experience**
- The dark design system and screens: start, goal form with the waking-up screen, skill map, lesson, tutor chat, quiz and progress header.
- Typed API client, accessibility and mobile layout, frontend tests.

## Hackathon

[Cosmo Hacks 2026](https://cosmohacks.devpost.com/), December 19, 2026 to January 18, 2027. All code is written in this window
(see the history). Planning documents were prepared before it.

**Prior work:** the idea grew out of a personal study app one of us built earlier
([study-hub](https://github.com/skinnymaskboieshkere/study-hub)). No code, videos or data from it are used here.

## Progress and Plan

What is done and what is left is tracked in [PROGRESS.md](PROGRESS.md). The plan to the submission is in
[docs/PLAN_TO_SUBMIT.md](docs/PLAN_TO_SUBMIT.md), and the next steps for each of us in [docs/NEXT_STEPS.md](docs/NEXT_STEPS.md) (in Russian).

## Further Documentation

| Document | What it covers |
|---|---|
| [docs/CONTEXT.md](docs/CONTEXT.md) | Status, decisions and which document wins (in Russian) |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Symptoms and fixes for the running app |
| [docs/DEMO.md](docs/DEMO.md) | Demo path and cache-only mode |
| [docs/LEGAL.md](docs/LEGAL.md) | Data, licences, AI providers and blockers before a pilot (in Russian) |
| [docs/SURVEY.md](docs/SURVEY.md) | Student pilot: consent and questions |
| [docs/DEVPOST.md](docs/DEVPOST.md) | Draft of the submission text |
| [docs/MASTER_PLAN.md](docs/MASTER_PLAN.md) | All tasks of the 30 days (in Russian) |
| [docs/HACKATHON_RULES.md](docs/HACKATHON_RULES.md) | Rules, dates and checklist (in Russian) |
| [AGENTS.md](AGENTS.md) | Instructions for the coding assistants |

## Credits

Our own code has no licence file yet. Third-party material:

- Lectures and subtitles: [CS50](https://cs50.harvard.edu/), [MIT OpenCourseWare](https://ocw.mit.edu/) and [Stanford Engineering Everywhere](https://see.stanford.edu/) ([CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)); [Open Yale Courses](https://oyc.yale.edu/) ([CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)). Non-commercial use only.
- Design skill [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the copy in `.claude/skills/unslop/` leaves out its scripts.
- Font [Onest](https://github.com/simpals/onest), [SIL Open Font License 1.1](https://openfontlicense.org/).
- Falcon pictures (`frontend/public/art/`) were generated with an AI image generator.
