# AI usage

Cosmo Hacks asks teams to disclose which AI tools they used and how. We add an entry after each working session.

| Date | Tool | Used for |
|---|---|---|
| 2026-12-12 to 2026-12-15 | Claude Code (Anthropic) | Before the event: idea discussion, competitor and rules research, drafting the architecture, plans, agent instructions and this README. No product code |
| 2026-12-15 | Codex with GPT-6.3 Astra, Claude Opus 5.6 (in T3 Code) | Before the event: reading the planning documents to check that the assistants understand the project. No product code |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 2: backend skeleton, health endpoint, settings and CORS tests |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 3: database models, Alembic migration, repositories, tests against a Neon test database |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 4: anonymous session cookie, signing, current_user dependency, tests |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 5: AI gateway (LiteLLM router with fallbacks, validation, retry, DB cache), tests with a fake model |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 6: goals API, roadmap schema and prompt, error mapping, tests with a fake AI gateway |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 7: OpenAPI contract export script, committed contract and drift test |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 1, task 1: CI workflow, .env.example, PR template, README run instructions |
| 2026-12-19 | Claude (Sonnet 5.5) in Claude Code | First real AI provider check: compared Gemini models on the roadmap prompt, tested rate limits, end-to-end run through the API; council of advisor sub-agents for project strategy |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 2 backend: plan for sources and videos, source/video/transcript tables, WebVTT parser, seed loader, tests |
| 2026-12-19 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 2 backend: YouTube playlist client and sync, AI video suggestion from the whitelist, lesson endpoint, tests |
| 2026-12-20 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 2 backend: tutor (transcript retrieval, answer with server-side timestamps, hourly limit), local Postgres for tests |
| 2026-12-20 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Week 2 backend: API keys through secret windows and the embedded browser, source whitelist, playlist sync, subtitles, tutor language, level and streak rules, quiz generation |
| 2026-12-19 | Claude Code (Anthropic) | Checked the team plan against the hackathon rules and the repository, and updated the planning docs (schedule, student survey, demo path, licences). No product code |
| 2026-12-20 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Deploy preparation: health and readiness endpoints, Secure cookie behind a proxy, Dockerfile, Render blueprint, deploy guide |
| 2026-12-20 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Demo mode without AI: cache warm-up command, readiness `ai` field, resilient video suggestion, demo script and guide; first Render deploy |
| 2026-12-20 | Claude (Sonnet 5.5 builder, Opus 5.6 reviewer) in Claude Code | Reliability: request ids in responses and logs, shared hourly AI budget, automatic secret scan of tracked files, runbook |
| 2026-12-19 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 | Week 1 Task 8: frontend skeleton and typed API client written by Astra, reviewed by Opus, checks run by the team |
| 2026-12-19 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 | Week 1 Task 9: design tokens, UI components and the /dev/ui showcase written by Astra and reviewed by Opus |
| 2026-12-19 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 | Week 1 Task 10: anonymous session retry helper, goal form and home page written by Astra, reviewed twice by Opus |
| 2026-12-19 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 | Week 1 Task 11: skill map layout, React Flow components and the goal page written by Astra, reviewed twice by Opus |
| 2026-12-21 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 | Week 1 Task 12: cold-start waiting screen, integration test, Vercel config and deploy notes written by Astra and reviewed by Opus |
| 2026-12-21 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 (review) | Week 2 Task 13: wrote tests first, implemented lesson navigation, video selection and playback, ran frontend checks. |
| 2026-12-21 | Claude Sonnet 5.5, Claude Opus 5.6 (review) | Added the third-party `unslop` design skill (CC BY 4.0, markdown only) under `.claude/skills/`; its scripts were left out. |
| 2026-12-21 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 (review) | Week 2 Task 14: wrote tests first, built tutor chat, citation jumps, playback fallback and request error handling. |
| 2026-12-21 | Codex with GPT-6.3 Astra (T3 Code), Builder | Task 14 review fixes: IME handling, citation parsing and labels, tutor errors, stale video cleanup and regression tests. |
| 2026-12-21 | Codex with GPT-6.3 Astra (T3 Code), Claude Opus 5.6 (review) | Week 2 Task 15: built quiz and progress UI, shared video jumps, fixed session and retry races, added regression tests. |
| 2026-12-22 | Claude Sonnet 5.6 | Swapped the model roles in `AGENTS.md`: Claude Opus 5.6 builds, GPT-6.3 Astra reviews and fixes. |
| 2026-12-22 | AI image generator (used by Artur), Claude Sonnet 5.6 | Artur generated the falcon mockups and art with an AI image generator; Claude trimmed the falcon originals Artur supplied and wrote the redesign spec. |
| 2026-12-22 | Claude Opus 5.6 (T3 Code), Builder | Dark redesign slice 1: dark theme tokens, Onest font, buttons, fields and radios, entry screen, goal screen, top bar and their tests. |
| 2026-12-22 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed dark redesign slice 1, fixed mobile stats wrapping and alert colors, and verified tests and browser layouts. |
| 2026-12-22 | Claude Sonnet 5.6 | Restored silent session recovery on deep links, which the review had changed. |
| 2026-12-22 | Claude Opus 5.6 (T3 Code), Builder | Dark redesign slice 2: skill map page (circle nodes, curved edges, sideways panning, phone route, selected skill panel) and its tests. |
| 2026-12-22 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed slice 2, fixed duplicate skill handling, long edges and selection scrolling, added regression tests and checked Chrome and the frontend build. |
| 2026-12-22 | Claude Sonnet 5.6, GPT-6.3 Astra (review) | Made two flaky frontend tests stable on a slow machine (longer waits, one race). |
| 2026-12-22 | Claude Opus 5.6 (T3 Code), Builder | Dark redesign slice 3: lesson page in two columns, shared timecode chip that brings the player into view, video list, quiz answers and result, and their tests. |
| 2026-12-22 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed slice 3, preserved the map link and tutor live region, tested restored XP and checked the mobile build in Chrome with mocks. |
| 2026-12-22 | Claude Opus 5.6 (T3 Code), Builder | Dark redesign slice 4: shared loading, error and not-found states, wake-up strip, tab titles and favicon, touch targets, demo-path test, `/dev/ui` primitives, README credits. |
| 2026-12-22 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed slice 4, fixed stale tab titles, strengthened demo navigation and request checks, verified README against origin/main and ran frontend checks. |
| 2026-12-22 | Claude Sonnet 5.5 (Claude Code), Builder (backend) | Locked skills get 409 `skill_locked` on video suggest/choose and quiz; anonymous usage report command `app.report`; flashcards backend with spaced repetition (decks, review queue); practice task with AI review (homework backend); Opus 5.6 reviewer found no blocking issues. |
| 2026-12-22 | Claude Sonnet 5.5 (Claude Code), Builder (backend) | Per-task hourly AI cap, `GET /me/today`, project review with three Opus 5.6 agents, plan to submission, merge of the backend branches into main (with the owner's OK). |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Fixed the P0 findings of the code audit (provider errors, per-task AI caps, requests in flight, tutor in Ukrainian, delete-my-data button and legal links, CI checks); Claude Opus 5.6 reviewed each part. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Rewrote the README with screenshots from a local run, added the next steps for both team members and the rule to keep the README current. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Backend for three features (map from a job posting, explain it back, missed questions as review cards), tests and plan. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Backend for the skill passport and the "skip what you know" test, tests and a check with real models. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Added twelve open courses and their official subtitles, fixed how video candidates are chosen. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Fixed why a beginner was offered CS50P lecture 8 instead of lecture 0 (course name counted twice); test, check with a real model; Claude Opus 5.6 reviewed. |
| 2026-12-22 | Claude Sonnet 5.6 (Claude Code), Builder | Backend for the level test before the skill map (8 AI questions, level from the score, retake), tests, plan and a check with real models. |
| 2026-12-23 | Claude Sonnet 5.6 (Claude Code), Builder | Three fixes before the pilot: right answers as text in the quiz and placement test, escaped characters in AI answers, a lock on quiz creation; tests and a check with real models; Claude Opus 5.6 reviewed. |
| 2026-12-23 | Claude Opus 5.6 (Claude Code, run as a subagent), Builder | Frontend batch 1: privacy-enhanced player that loads only on Play or a timecode, AI labels, 404 page, `/dev/ui` only in development, two bug fixes, security headers, lesson page split, footer; tests and browser checks. |
| 2026-12-23 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed frontend batch 1, fixed late player callbacks after failure, clarified cookie timing and tested player cleanup, lesson requests and CSP. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Frontend batch 2: level test between the goal and the map, optional job posting, "Retake level test" on the map; tests, browser checks and one run against the real backend. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed frontend batch 2, fixed stale levels, retry timing and invalid resubmission, tested the guest flow and updated screenshots and README. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Frontend batch 3: practice task with AI review and "Explain it back" on the lesson page, "Added to your review cards" in the quiz, passed practice on the map; tests, browser checks and one run against the real backend. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed frontend batch 3, fixed stale reviews and practice progress, added regression tests and updated README with mocked screenshots. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Frontend batch 4: card review (`/review`), Today screen (`/today`), "Make flashcards" on the lesson page, "Continue learning" on the entry screen; tests, browser checks and one run against the real backend. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed frontend batch 4, fixed queue and loading issues, added regression tests, ran checks and updated README with stub screenshots. |
| 2026-12-24 | Claude Sonnet 5.6 (T3 Code), Builder | Pre-pilot fixes from the live run: honest "no matching lecture" note, transcript-aware video shortlist, tutor excerpts that include the explanation, quiz and card prompts, 12-hour first review, repeat-safe review, `app.report --since`; tests. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Example goals and the list of covered subjects on `/start`; tests and browser checks with a stub API. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed /start examples and course coverage, fixed posting validation, strengthened tests and refreshed the README screenshot with stub data. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Answer language picker in the tutor, right-to-left Arabic answers; tests and browser checks with a stub API. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer and fixer | Reviewed tutor language selection, improved answer and timestamp accessibility, tested retries and updated lesson screenshots with sample data. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | Skill passport: the link on `/today` and the public page `/p/:token`; tests, browser checks and README screenshots with a stub API. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer | Reviewed skill passport privacy, sharing and layout. Fixed referrer rules, credential handling, stale results and copy feedback. Ran frontend checks and local stub tests. |
| 2026-12-24 | Claude Opus 5.6 (T3 Code), Builder | "I already know some of this" on the skill map: rules, short test, result and map refresh; tests, browser checks and README screenshots with a stub API. |
| 2026-12-24 | GPT-6.3 Astra (Codex), Reviewer | Reviewed placement against the API, fixed stale map reads and extra requests after rejected submissions, added regression tests and checked both layouts with a stub API. |
| 2026-12-26 | Claude Sonnet 5.6 (Claude Code), Builder | Moved the `/api` rewrite to the new API server, added a test for the rewrite and checked the main path against the server. |
| 2026-12-26 | GPT-6.3 Astra (Codex), Reviewer | Checked the Render URL, rewrite order, headers and API readiness, ran frontend checks and clarified the pending Vercel check. |
| 2026-12-26 | GPT-6.3 Astra (Codex), Reviewer | Separated reported browser use from pre-migration measurements in the frontend deployment guide. |
| 2026-12-27 | Claude Sonnet 5.6 (Claude Code), Builder | Replaced the free-text goal on `/start` with a list of eight courses, updated tests and README, and checked which lectures each course gets on the server. |
| 2026-12-27 | GPT-6.3 Astra (Codex), Reviewer | Reviewed the eight course choices, demo goal, form accessibility, tests and documentation, and ran frontend checks and the production build. |
| 2026-12-28 | Claude Sonnet 5.6 (T3 Code), Builder | Submission documents: security, privacy, terms, compliance, challenges, to-do, English architecture and API notes, Russian notes moved to `docs/ru/`, README and Devpost draft updated, official rules re-checked. |
| 2026-12-28 | Claude Sonnet 5.6 (T3 Code), Builder | Privacy notice completed, database errors no longer quote student text, request log lines now written; tests. |
| 2026-12-28 | Claude Sonnet 5.6 (T3 Code), Builder | Checked the demo video, uploaded it to YouTube, filled the Devpost draft, linked the video in the repository. |
| 2026-12-28 | Claude Sonnet 5.6 (T3 Code), Builder | Added the MIT licence after both authors agreed. |
