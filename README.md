# SkillPath (working title)

A game-like learning app for students: pick a goal, get a skill map, and learn it one skill at a time.

Built for [Cosmo Hacks 2026](https://cosmohacks.devpost.com/), theme **Tech for Student & Community Life**, College+ division.

> **Status (Dec 15, 2026): planning documents only. There is no code yet.**
> The idea, research, architecture and plans were prepared before the event.
> All code will be written during the official build window, Dec 19, 2026 to Jan 18, 2027.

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

## Planned stack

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

## How to run

Nothing to run yet. Setup instructions will appear here as the code lands.
