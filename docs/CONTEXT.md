# Project context and handoff

Everything an agent needs to start working on SkillPath without the earlier conversations. Last updated: 15 Dec 2026 (status line: 22 Dec).

## 1. Where things stand

- **Hackathon:** Cosmo Hacks 2026, online, College+ division, team of 2. All rules: `docs/ru/HACKATHON_RULES.md`.
- **Build window:** 19 Dec 2026 18:00 Kyiv to 19 Jan 2027 00:00 Kyiv. Internal schedule: feature freeze 13 Jan, demo video 14–15 Jan, submit 16 Jan, 17 Jan is a reserve.
- **Status (22 Dec):** the main path works end to end (goal, map, video lesson, tutor, quiz); see `README.md` (Progress and what is left) and `docs/ru/PLAN_TO_SUBMIT.md`. This file was written on 15 Dec, so older sections below describe the start.
- **GitHub:** <https://github.com/FRP61/skillpath>, public, created empty on 15 Dec.
  It contains only the planning docs, agent instructions and README, pushed on 15 Dec. Code starts after the kickoff.
- **Devpost:** the team (one project, two members) is formed after the kickoff. Steps: `docs/ru/HACKATHON_RULES.md`, section 10.

## 2. People

| Person | GitHub | Role |
|---|---|---|
| Artur (team lead) | `skinnymaskboieshkere` | **B:** frontend, design, game feel, demo |
| Partner | `SatohyNo` (admin, both teammates own the `FRP61` organization) | **A:** backend, AI, content, deployment of API and DB |

Explain decisions to Artur in Russian, in 1–3 sentences, without jargon. Both teammates must be able to explain the code to judges.

## 3. Which document wins

The documents were written over several days, and `PLAN.md` still contains early proposals. On conflict use this order:

1. `docs/ru/HACKATHON_RULES.md` — anything about rules, dates, submission.
2. `docs/ru/ARCHITECTURE.md` — anything technical. **Approved by Artur.**
3. `docs/plans/<week>.md` — how to implement the current tasks.
4. `docs/ru/MASTER_PLAN.md` — task list by epic and week.
5. `docs/ru/PLAN.md` — product idea, audience, competitors, theme fit.

Known stale spots in `PLAN.md`:

| `PLAN.md` says | Current decision |
|---|---|
| Fastify + SQLite backend, zod schemas for AI output (sections 7, 9) | **Python FastAPI + Postgres (Neon), Pydantic schemas** |
| Write on the same stack as Study Hub (section 4) | Only the frontend stack is similar. No Study Hub code |
| Progress in a local DB (section 13) | **Progress on the server**, anonymous cookie session, no sign-up |
| Create the repository after the start (section 0) | The repository was created in advance and holds only planning docs. Code starts after kickoff |
| Audience: people changing profession (section 2) | **Students** learning a skill their curriculum does not give them (section 14) |
| 3-minute pitch (sections 9, 10) | Demo video is **2–3 minutes and must start by naming the division** |
| Days 24–30 table (section 9): "no new features after day 24", video on day 29, submit on day 30 | Freeze **13 Jan (day 26)**, video days 27–28, submit **16 Jan (day 29)**, day 30 reserve. Student survey and the "hello" deploy are in week 2 |

## 4. Product decisions already made (do not reopen without the team)

- User types a goal, gets a skill map, learns skill by skill. Practice comes right after each skill.
- Video is the base, AI is a personal tutor around it (explains, asks questions, cites timestamps).
- Videos come only from a hand-picked whitelist of trusted sources. AI ranks candidates and never invents links.
- Skill check = quiz + self-check against criteria + AI review of the answer. No server-side code execution in the MVP.
- Game layer: XP, streak, "Skill unlocked". Flashcards with spaced repetition.
- Knowledge graph is our own simple graph, no Obsidian sync. It is among the first things to cut if time is short.
- Deep, hand-checked demo goal: **Computer Vision Engineer**. Other goals are generated on the fly.
- Nothing is taken from the earlier Study Hub project except ideas and design taste: no code, no videos, no course data.
- UI and content in English only.
- AI: free tiers from several providers behind one gateway with fallbacks and a DB cache.
- MVP core must work end to end by day 21. **No new features after 13 Jan (day 26).**
- **Tutor timestamps (agreed 19 Dec):** a timestamp is shown only where a real transcript segment backs it. Without a transcript the tutor
  answers with no timestamp and says it is "not from the source". Never invent a timestamp.
- **One demo path:** goal → skill map → video → question to the tutor that jumps to the exact minute → quiz.
  Knowledge graph, flashcards and AI review of practice are shown in one line or left out of the video.
- **Demo mode without AI is mandatory** (provider limits and a cold-started host can break a live demo). Do an early "hello" deploy
  with the session cookie through the `/api` proxy in week 2, not later.
- The demo video is written first and starts by naming the division. It is 2–3 minutes.

## 5. Still open (ask the team, do not decide silently)

1. Final product name and visual style. "SkillPath" is a working title and another product already uses a similar name.
2. The source whitelist (postponed on purpose).
3. ~~Where the tutor gets the video's text.~~ **Decided 19 Dec:** only transcripts we load from open-licence courses (`seed/transcripts`),
   timestamps only where a transcript backs them, no scraping and no invented timestamps. Details: `docs/plans/2026-12-19-week2-sources-videos.md`.
4. ~~Which AI providers and models.~~ **Decided 20 Dec:** Gemini (`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`) with Groq (`gpt-oss-120b`) as the
   fallback, all checked with real calls. Free daily limits are still unmeasured. See `PROGRESS.md`.
5. Licences. Check the licence of every course and transcript (for example CS231n) before relying on it. Use only official transcripts and credit the author.
   **Checked 20 Dec:** CS50P and CS50 AI and the three MIT OCW courses in `seed/sources.json` are CC BY-NC-SA 4.0; CS50 subtitles are official files (credit in `seed/README.md`).
6. Hosting. Candidates: Vercel for the frontend, Render for the API, Neon for Postgres. Re-check the free limits before choosing.
   Frontend and API on different domains break the session cookie in some browsers, hence the `/api/*` proxy in the architecture.

## 6. Judging, in one minute

Five criteria, 20 points each: creativity, functionality, technical implementation, **impact and theme fit**, presentation.
Ties go to impact first. Our weakest point is impact, so: speak to students in all copy, and test with 5–10 real students
starting in week 2 (anonymous events, consent, no names) to show one quote and one number in the video. Workshops add 3 points each.

## 7. Day 1 checklist (19 Dec, after 18:00 Kyiv)

1. Check the date and time. Before 18:00 Kyiv nothing below is allowed.
2. The folder is already linked to the GitHub repository. Artur creates the working branches (agents do not).
3. Already in the repo: `README.md`, `.gitignore`, `AI_USAGE.md`, `PROGRESS.md`. Extend them, do not recreate them.
4. Start `docs/plans/2026-12-14-week1-foundation.md`, task 1.
5. Register the Devpost project and add the second member.

## 8. How the team works with agents

- T3 Code, project "SkillPath (Cosmo Hacks)". Claude Opus 5.6 and Claude Sonnet 5.6 build, GPT-6.3 Astra reviews and fixes (swapped by Artur on 2026-12-22; before that it was the other way round). Details: `AGENTS.md`.
- One task = one Builder thread, then one Reviewer thread on the same branch.
- Commit in small steps through the whole month from both accounts: organizers review the commit history for prize eligibility.
