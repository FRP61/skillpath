# Devpost description (draft)

The text to be submitted is in the team's Devpost draft, filled on 28 December; edit it there. This file is the outline.
Add numbers and quotes only when they are real (see `docs/SURVEY.md`). The video must start with: "We compete in the College/University division."

- **Division:** College/University. **Theme:** Tech for Student & Community Life.
- **Live:** https://skillpath-lyart-beta.vercel.app/ **Code:** https://github.com/FRP61/skillpath
- **Video:** https://youtu.be/F61Vr_qc218 (2:39, unlisted)

## Who it is for
Students who want a skill their own program does not teach, or want to get ready for a job or internship they found.

## Inspiration
Students who want a new skill ("I want to become a Computer Vision engineer") hit three walls: they do not know the order of
topics, they drown in random videos, and nobody answers their questions at 2 a.m. Courses from MIT and Harvard are free, but
they are a list of lectures, not a path.

## What it does
SkillPath turns a course into a skill map and then a game:
1. You pick one of eight courses, and can paste a job posting. An optional test sets your level.
2. AI builds a map of skills with prerequisites. You can skip the ones you already know with a short test.
3. Each skill gets a lecture from a **whitelist of 17 open courses** (MIT, Yale, Stanford, Harvard CS50). The AI only ranks
   the list and never invents links; if nothing fits, the lesson says so.
4. An **AI tutor** answers questions about the lecture. Where it has subtitles (281 of 441 videos) it cites the minute:
   click it and the player jumps there.
5. A **quiz** with XP and a streak unlocks the next skills. You can explain the idea back, do a practice task with AI
   review, and repeat flashcards of what you missed.
6. A **skill passport** link shows only what you proved.

## How we built it
- Backend: Python, FastAPI, SQLAlchemy 2, Postgres (Neon), Alembic. Layers: routers, services, repositories.
- One AI gateway (LiteLLM Router): fallback between Gemini and Groq models, output validated with Pydantic, answers cached, a shared hourly and daily budget.
- Tutor: keyword retrieval over **official subtitles we loaded ourselves**; the model returns excerpt numbers and the server maps them to real timestamps, so a clickable timestamp always comes from the subtitles.
- Safety: user text and video text are escaped inside delimiters in every prompt; anonymous signed cookie; no secrets in the repository (a test scans for them).
- Frontend: React, Vite, TypeScript, Tailwind, a typed API client generated from the OpenAPI contract.
- Demo mode: a demo path warmed into the cache keeps working when the AI providers are down.
- Hosting: Vercel (website), Render (API), Neon (database).

## Challenges
- Free AI limits: solved with the gateway, cache, budget and a cache-only demo mode.
- Honest citations: solved by letting the server, not the model, produce timestamps.
- A real database in production: we hit a schema drift on Neon and added a rule never to edit an applied migration.

## Accomplishments
- The whole loop works on the live site; automated tests run in CI on every change.
- After the pilot: the numbers from `app.report` and one quote from a student, with permission, no name.

## What we learned
Test with the real model: green tests can still hide a wrong minute. An honest "we have no lecture for this" beats a
confident wrong one.

## What was before the hackathon
An earlier personal idea called "Study Hub" and our planning documents (pushed on 15 Dec). No code, videos or data from
Study Hub are used. All product code in the repository was written during the build window, from 19 Dec.

## Team
- SatohyNo: backend, AI and content.
- skinnymaskboieshkere (Artur): frontend, design and game experience.

## AI use
See `AI_USAGE.md`. In the product: Gemini and Groq models write the skill map, rank videos, answer tutor questions and write quizzes.
In development: Claude (Anthropic) and GPT (OpenAI) coding agents wrote and reviewed code; the team reads, understands and can explain all of it.

## Credits
Lectures and subtitles: MIT OpenCourseWare, Harvard CS50 and Stanford Engineering Everywhere (CC BY-NC-SA 4.0), Open Yale
Courses (CC BY-NC-SA 3.0). Design skill "unslop" by Damir Sokolovsky (CC BY 4.0). Font Onest (SIL OFL 1.1). The falcon
pictures were generated with an AI image generator.

## Built with
python, fastapi, postgresql, neon, react, typescript, vite, tailwindcss, litellm, gemini, groq, youtube-iframe-api, render, vercel
