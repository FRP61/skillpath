# Progress

## TODO

- [x] Idea, hackathon rules research, architecture, 30-day plan, week 1 plan
- [x] Repository in the FRP61 organization, planning docs and agent instructions pushed
- [ ] Kickoff: Dec 19, 18:00 Kyiv. No code before that
- [ ] Form the team on Devpost
- [ ] Week 1: goal and level → AI-generated skill map (`docs/plans/2026-12-14-week1-foundation.md`)
  - [x] Task 10: goal form and session recovery
- [ ] Week 2: lesson with video, AI tutor and quiz
- [ ] Week 3: practice, flashcards, knowledge graph
- [ ] Week 4: demo content, stability, deploy, demo video, submission by Jan 17

## Log

- **2026-12-19, Week 1 Task 8.** Set up the frontend, typed client and local cookie proxy.
  Generated types from the contract at `a676df5` pending its merge. Verified the proxy with a local stub.
  Deviations from the plan: shadcn/ui is initialised in Task 9, not here; README run notes wait for PR #2 (it edits README), so the commands are in AGENTS.md for now.

- **2026-12-19, Week 1 Task 9.** Design tokens, shadcn-style button/card/progress/badge (written by hand, no components.json) and the /dev/ui showcase.
  Follow-ups from review, not blocking: tokens for the card border and page background (two hard-coded hex values), guard Progress against NaN, lazy-load /dev/ui so it stays out of the main bundle.

- **2026-12-19, Week 1 Task 10.** Added the home form and navigation to the goal URL. Plan correction: create a session only on a session_required 401 and retry once to preserve progress across reloads.

- **2026-12-15.** Published the planning documents, agent instructions and README. No product code yet.
