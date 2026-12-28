# Week 2 Frontend Implementation Plan (role B)

**Goal:** One skill end to end in the browser: open a skill on the map, choose a video, watch it, ask the tutor and jump to the cited minute, take the quiz, see XP.

**Spec:** `docs/ru/ARCHITECTURE.md`, `docs/ru/PLAN.md` (section 10, the demo path), `docs/plans/2026-12-19-week2-sources-videos.md`, `docs/plans/2026-12-20-week2-quiz-xp.md`, and the API contract `contract/openapi.json` (types in `frontend/src/api/schema.d.ts`, regenerated with `npm run gen:api`).

## Global Constraints

- Everything from `docs/plans/2026-12-14-week1-foundation.md` still applies: English UI, strict TypeScript, tests first, no new dependency without the owner's OK, small commits, no `dangerouslySetInnerHTML`, files UTF-8 without BOM.
- Videos play only in the official YouTube embedded player (IFrame Player API, an external script, not an npm package). Nothing is downloaded.
- Every lesson shows the source name and its licence (CC BY-NC-SA 4.0) and a link to the original.
- API errors the UI must handle: `401 session_required` (use `withSessionRetry`), `503 ai_unavailable` with `Retry-After` (whole seconds only), `502 ai_invalid_output`, `429 rate_limited` (30 tutor questions per hour), `409` with `no_video_chosen`, `skill_locked`, `video_not_available`, `retry_not_allowed`, `404`, `422`.
- Tutor citations: `citations[].start_seconds` seeks the player; text markers `[1]` are citations, `[1, 2]` is two citations; `from_source = false` shows "Not from the video" and no timestamp.
- Quiz: correct answers arrive only after answering; `video_id` in the quiz response is the video its timestamps belong to; a locked skill gives 409.
- XP: +10 for a correct first answer, +50 for a passed skill (at least 60% correct), level = XP // 100 + 1; the streak is counted in the student's time zone (`tz` query parameter).
- Demo path priority (PLAN section 10): goal, map, video, tutor question with a jump to the minute, quiz. Cut first: knowledge graph, tutor modes, answer types, AI practice review.

## Review Focus

1. Skill without a transcript (MIT videos): the tutor must say "not from the video", and no timestamp is ever shown.
2. A video that is not embeddable or was removed (`video_not_available`): a clear message and a way to choose another video.
3. Slow or failing AI (503 with Retry-After, 502): the page keeps working; retry is possible and never double-submits.
4. Rapid repeated clicks: choose video, send tutor question, answer a quiz question; each sends one request.
5. The player script fails to load (blocked, offline): the lesson still shows the video link and the other panels.

---

### Task 13 (done, e171d80): Types, routes and the lesson page with video choice and player

**Files:** `frontend/src/api/schema.d.ts` (regenerated), `frontend/src/pages/LessonPage.tsx`, `frontend/src/features/lesson/*` (video suggestions list, chosen-video panel, `YouTubePlayer` wrapper, source and licence line), `frontend/src/lib/youtube.ts` (load the IFrame API once, create and destroy the player, seek to a second), router changes, tests next to each file.

- Route `/skills/:skillId` (uuid checked on the client). The skill panel on the goal page gets an "Open lesson" button for `open` and `done` skills (locked skills stay unselectable).
- `GET /skills/{id}/lesson` drives the page; `POST /skills/{id}/videos/suggest` lists 2-3 candidates; `PUT /skills/{id}/video` chooses one; then the player shows it.
- Player wrapper exposes `seekTo(seconds)` through a ref or a small context so the tutor panel (Task 14) can call it. Subtitles on in the user's language through the embedded player parameters; the UI stays English.
- Tests: error mapping for 409 codes, suggestions then choose then player mounted, player script failure falls back to a link, no request after unmount, double click on choose sends one request.
- Commit `feat: lesson page with video choice and player`.

### Task 14: Tutor chat with cited timestamps

`frontend/src/features/tutor/*`. `POST /skills/{id}/tutor` with `{question 3-500 chars, language}`; answer text with `[n]` markers rendered as buttons that call `seekTo`; `from_source = false` shows "Not from the video"; 429 shows the wait time; tests for marker parsing (`[1]`, `[1, 2]`, `arr[0]` untouched), seek on click, 429 and 503 messages, double submit. Commit `feat: tutor chat with timestamp jumps`.

### Task 15: Quiz, XP and progress

`frontend/src/features/quiz/*`, `frontend/src/features/progress/*`. `POST /skills/{id}/quiz`, `POST /quizzes/{id}/answer`, `POST /quizzes/{id}/retry`, `GET /me/progress?tz=`; question timestamps seek the player when the quiz video is the chosen video; XP bar, level and streak in the page header; finishing a skill refreshes the map (dependent skills open). Tests for scoring display, retry only after a failed finished quiz, header refresh, one request per answer. Commit `feat: quiz with XP and progress`.

### Task 16: Demo polish (replaced by `2026-12-22-dark-redesign.md`; do not build the text below)

Start by reading the unslop skill and writing down its five-line direction (Product, Character, World, Moments, Signature) in PROGRESS.md; the owner confirms it before any edit. Brand violet, radii and shadows from `tokens.css` stay unless the owner agrees. One bright element per screen (the skill map and the lesson player are the candidates), quiet chrome, tinted neutrals, no glow and no emoji labels. Map canvas matches the light theme, mobile layout, keyboard and contrast pass, empty and loading states, a short end-to-end vitest of the demo path with mocked fetch. Commit `feat: demo polish for the lesson flow`.
