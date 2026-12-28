# SkillPath

**Pick a course, get a skill map, and learn it one skill at a time, with an AI tutor that points to the minute of the lecture it is quoting.**

**Demo video (2:39):** [youtu.be/F61Vr_qc218](https://youtu.be/F61Vr_qc218)

**Live:** [skillpath-lyart-beta.vercel.app](https://skillpath-lyart-beta.vercel.app/) (the free server sleeps, so the first request can take about a minute)

SkillPath is a game-like learning app for students who want to get good at something their own program does not teach,
or to get ready for a job they want. You pick a course such as *Computer vision*, get a map of the skills you
need, watch open university lectures, ask questions about them, and pass a short quiz to unlock the next skill.

**Starting from a job or internship:** paste the text of the posting with your course, and the map follows the skills it
asks for, with the same lectures and quizzes. The optional level test uses only the course.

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

1. **Set a goal.** Select **Continue as guest** and pick one of eight courses on `/start`. The course sets the goal; the lecture for each skill is picked from all our courses. You can add a job posting. Choose **Take the level test** or **Skip the test**, confirm or change your starting level, then select **Create my skill map**.
2. **See the map.** AI builds the skills in order, with what depends on what. Locked skills open as you pass quizzes.
3. **Learn a skill.** A lecture from a whitelist of open courses plays on the page. The AI only picks from that list; it never invents links.
4. **Ask.** The tutor answers about the lecture. Where the lecture has subtitles it cites them: click a timestamp and the player jumps there.
5. **Check yourself.** A quiz gives XP, a streak, and unlocks the next skills.

## Main Features

This list contains only what is implemented.

### Skill map and lessons
- The optional level test asks eight questions about the course. You can skip it even while the questions are loading.
- Select **Retake level test** on the map. If your result differs from the level of your latest map for that goal, you can create a new map. Your existing map and XP stay. The new map does not reuse the job posting.
- **Skip what you know.** Select **I already know some of this** on the map and answer two AI-written questions about each of your next unfinished skills, up to six skills. A skill is completed without a quiz and without XP when both answers are right and the skills it depends on are completed. You can take this test once per map.
- A skill map generated for the course you pick, with prerequisites, progress and locked skills.
- Lectures from 17 open courses of MIT, Yale, Stanford and Harvard ([the list](#courses)), with the course and licence shown.
- When no lecture in the courses teaches a skill, the lesson says so and shows the closest one.
- You can pick another video for a skill. The official YouTube player loads in privacy-enhanced mode only when you select Play or a timestamp in the tutor, quiz or explanation review. The app never downloads videos.

### AI tutor, quiz and progress
- **Tutor answers with timestamps** for lectures that have subtitles (281 of the 441 videos). The model only names which excerpt it used; the server turns that number into the real time, so a clickable timestamp always comes from the subtitles.
- **Quiz** with 3-5 questions, explanations and a link to the moment in the lecture; a failed quiz can be retried. Feedback tells you when a mistake was added to your review cards.
- **Explain it back.** Write what you understood. The AI points out what you got right and what you missed. When a gap has a timestamp, select it to jump to that part of the lecture.
- **Practice with AI review.** Request a task, reveal a hint if needed, and submit text or code. The AI reviews each criterion and suggests a next step. The first pass earns XP and adds a pencil mark to the skill map.
- **XP, level and a day streak.** Each question pays XP once.
- **Answer language.** Choose one of 12 languages for the tutor's answers. It starts with your browser's language (otherwise English) and keeps your choice until you reload the page. The video and its quotes stay as they are.
- **Flashcards.** Select "Make flashcards" in a lesson or review questions you missed in a quiz. Reveal the answer and say whether you knew it. Your choice schedules the next review: a card you did not know comes back after 12 hours. Reviewing cards earns no XP.
- **Today.** Select "Continue learning" on the home page or the SkillPath logo in the progress header to see cards due, open the next lesson or return to its skill map. Opening Today or Review does not create a student session.
- **Skill passport.** On Today, select "Get my link" for a public page with the skills you proved in a quiz or practice: goal, date, quiz score, level and XP, plus a name if you want one. Asking again returns the same link, and you can revoke it at any time. The page opens without a session and asks search engines not to index it.

### Running it safely
- One AI gateway with fallback between Gemini and Groq models, validated output, a shared cache, hourly, daily and per-task budgets, and a cap on requests in flight.
- **Demo mode:** a demo path warmed into the cache keeps working when the AI providers are down.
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
have none with timestamps, so the tutor and quiz work for them without one. The course you pick on
`/start` sets the goal, not the lecture list: a general skill, such as basic math, can get a lecture from another course.

## Screenshots

The home page, goal, level test, desktop maps, screenshots 4 through 6 and screenshots 8 through 15 use sample data in a local build. The other screenshots come from an earlier run with real models and course data.

| | |
|---|---|
| ![Home](docs/screenshots/14-home.png) <br> **1. Start** as a guest or continue learning | ![Goal and optional job posting](docs/screenshots/02-posting.jpg) <br> **2. Goal** and optional job posting |
| ![Level test question](docs/screenshots/02-test.jpg) <br> **Optional level test** | ![Skill map with the buttons I already know some of this and Retake level test](docs/screenshots/16-map.png) <br> **3. Skill map** with prerequisites |
| ![Lesson](docs/screenshots/04-lesson.jpg) <br> **4. Lesson** from an open course | ![Tutor](docs/screenshots/05-tutor.jpg) <br> **5. Tutor** citing the minute of the lecture |
| ![Quiz](docs/screenshots/06-quiz.jpg) <br> **6. Quiz** feedback and a link to the lecture | <img src="docs/screenshots/07-mobile.jpg" alt="Skill map on a phone" width="300"><br> **7. Mobile layout** |
| ![Explanation and practice feedback](docs/screenshots/08-reviews.jpg) <br> **8. Explain it back** with a link to the lecture | ![Practice task and criteria](docs/screenshots/09-practice.jpg) <br> **9. Practice** with a text or code answer |
| ![Quiz feedback with a review card notice](docs/screenshots/10-lesson.jpg) <br> **10. Quiz** with a new review card | ![Pencil on the skill and Practice passed in the details](docs/screenshots/11-map.jpg) <br> **11. Practice passed** on the map |
| ![Today with cards due, the next skill and the skill passport](docs/screenshots/12-today.png) <br> **12. Today** | ![Review question before revealing the answer](docs/screenshots/13-review.png) <br> **13. Review** |
| ![Public skill passport with proven skills by goal](docs/screenshots/15-passport.png) <br> **14. Skill passport** behind a shared link | ![Two skills skipped after the short test](docs/screenshots/17-skipped.png) <br> **15. Skip what you know** |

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

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). API reference: [docs/API.md](docs/API.md). Deployment: [docs/DEPLOY.md](docs/DEPLOY.md), [docs/DEPLOY_FRONTEND.md](docs/DEPLOY_FRONTEND.md).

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

The contributions come from the Git history of `main` on 28 December 2026 (144 commits, not counting merges). Both
members use AI coding assistants (see [AI_USAGE.md](AI_USAGE.md)).

**[@SatohyNo](https://github.com/SatohyNo) — Backend, AI and content** (95 commits)
- Database, anonymous sessions, the AI gateway with budgets and demo mode, the API contract.
- Course whitelist, subtitles, video suggestion, the tutor with real timestamps, quiz, XP and unlocking.
- Flashcards, practice review, account deletion, deployment of the API, CI and audit fixes.

**[@skinnymaskboieshkere](https://github.com/skinnymaskboieshkere) — Frontend, design and game experience** (49 commits)
- The dark design system, guest entry, goal and job posting form, level test, skill map, lesson, tutor chat, quiz, practice, Explain it back and progress header.
- Typed API client, accessibility and mobile layout, frontend tests.
- The course picker on the start page and the current API hosting.

**Notes on attribution**
- Each commit is counted for the member whose account authored it, including work written with an AI assistant.
- The split is by role, not by folder: some backend commits make small `frontend/` changes needed by an API change, so
  commit counts should not be compared one-to-one.

## Hackathon

[Cosmo Hacks 2026](https://cosmohacks.devpost.com/), December 19, 2026 to January 18, 2027. All code is written in this window
(see the history). Planning documents were prepared before it.

**Prior work:** the idea grew out of a personal study app one of us built earlier
([study-hub](https://github.com/skinnymaskboieshkere/study-hub)). No code, videos or data from it are used here.

## Progress and Plan

What is left is in [TODO.md](TODO.md); what was done, with the problems met on the way, is in [PROGRESS.md](PROGRESS.md).

## Further Documentation

| Document | What it covers |
|---|---|
| [SECURITY.md](SECURITY.md) | How to report a vulnerability, what is protected and what is missing |
| [PRIVACY.md](PRIVACY.md) | What data is stored, why, who receives it, retention (also on the site) |
| [TERMS.md](TERMS.md) | Terms of use (also on the site) |
| [COMPLIANCE.md](COMPLIANCE.md) | GDPR mapping, processors and the to-do before a real launch |
| [TECHNICAL_CHALLENGES.md](TECHNICAL_CHALLENGES.md) | Problems we hit and how they were solved |
| [TODO.md](TODO.md) | What is left to do |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the parts fit together |
| [docs/API.md](docs/API.md) | Endpoints |
| [docs/DEPLOY.md](docs/DEPLOY.md), [docs/DEPLOY_FRONTEND.md](docs/DEPLOY_FRONTEND.md) | Deployment |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Symptoms and fixes for the running app |
| [docs/DEMO.md](docs/DEMO.md) | Demo path and cache-only mode |
| [docs/SURVEY.md](docs/SURVEY.md) | Student pilot: consent and questions |
| [docs/DEVPOST.md](docs/DEVPOST.md) | Draft of the submission text |
| [docs/CONTEXT.md](docs/CONTEXT.md) | Status, decisions and which document wins |
| [docs/ru/](docs/ru/) | The team's planning notes, in Russian |
| [AGENTS.md](AGENTS.md) | Instructions for the coding assistants |

## Credits

Our own code is under the [MIT License](LICENSE). It does not cover third-party material, including the subtitles in
`seed/transcripts/`, which keeps its own licence:

- Lectures and subtitles: [CS50](https://cs50.harvard.edu/), [MIT OpenCourseWare](https://ocw.mit.edu/) and [Stanford Engineering Everywhere](https://see.stanford.edu/) ([CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)); [Open Yale Courses](https://oyc.yale.edu/) ([CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/)). Non-commercial use only.
- Design skill [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the copy in `.claude/skills/unslop/` leaves out its scripts.
- Font [Onest](https://github.com/simpals/onest), [SIL Open Font License 1.1](https://openfontlicense.org/).
- Falcon pictures (`frontend/public/art/`) were generated with an AI image generator.
