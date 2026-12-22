# Devpost description (draft)

Fill the `<...>` places only with real numbers and quotes (see `docs/SURVEY.md`). Delete this note before submitting.
Submit in English. The video must start with: "We compete in the College/University division."

## Inspiration
Students who want a new skill ("I want to become a Computer Vision engineer") hit three walls: they do not know the order of
topics, they drown in random videos, and nobody answers their questions at 2 a.m. Courses from MIT and Harvard are free, but
they are a list of lectures, not a path.

## What it does
SkillPath turns a goal into a skill map and then a game:
1. You type a goal. AI builds a map of skills with prerequisites.
2. Each skill gets a video from a **whitelist of open courses** (MIT OpenCourseWare, CS50). The AI only ranks the list; it never invents links.
3. An **AI tutor** answers questions about the video and cites the minute: click it and the player jumps there.
4. A short **quiz** with XP and a streak; passing unlocks the next skills.

## How we built it
- Backend: Python, FastAPI, SQLAlchemy 2, Postgres (Neon), Alembic. Layers: routers, services, repositories.
- One AI gateway (LiteLLM Router): fallback between Gemini and Groq models, output validated with Pydantic, answers cached, a shared hourly and daily budget.
- Tutor: keyword retrieval over **official subtitles we loaded ourselves**; the model returns excerpt numbers and the server maps them to real timestamps, so a timestamp can never be invented.
- Safety: user text and video text are escaped inside delimiters in every prompt; anonymous signed cookie; no secrets in the repository (a test scans for them).
- Frontend: React, Vite, TypeScript, Tailwind, a typed API client generated from the OpenAPI contract.
- Demo mode: the demo path is warmed into the cache, so the app works even if the AI providers are down.

## Challenges
- Free AI limits: solved with the gateway, cache, budget and a cache-only demo mode.
- Honest citations: solved by letting the server, not the model, produce timestamps.
- A real database in production: we hit a schema drift on Neon and added a rule never to edit an applied migration.

## Accomplishments
- <number from `app.report`: students, skills passed, quiz answers>
- <one quote from a student, with permission, no name>
- <test count and the fact that CI is green>

## What we learned
<2-3 real sentences from the team>

## What was before the hackathon
An earlier personal idea called "Study Hub" and our planning documents (pushed on 15 Dec). No code from it is used.
All code in the repository was written between 19 Dec and 18 Jan.

## AI use
See `AI_USAGE.md`. In the product: Gemini and Groq models write the skill map, rank videos, answer tutor questions and write quizzes.
In development: Claude (Anthropic) and GPT (OpenAI) coding agents wrote and reviewed code; the team reads, understands and can explain all of it.

## Credits
Videos: MIT OpenCourseWare and CS50 (CC BY-NC-SA 4.0, credited in the app). Design skill "unslop" by Damir Sokolovsky (CC BY 4.0).

## Built with
python, fastapi, postgresql, neon, react, typescript, vite, tailwindcss, litellm, gemini, groq, youtube-iframe-api, render, vercel
