# Frontend for the finished backend

Written on 23 Dec 2026, when the backend on `main` had every route below. Sources: `docs/ru/FOR_ARTUR.md`,
`docs/ru/CODE_AUDIT_2026-12-22.md`, `docs/plans/2026-12-22-level-test.md`. Request and response shapes come from
`frontend/src/api/schema.d.ts`, not from this file.

## Look

The new screens have no mockups. They reuse the tokens and components of `2026-12-22-dark-redesign.md`: dark page,
capsule buttons at least 44 px high, content on the page background (no card boxes), one accent. Add reusable pieces
to `/dev/ui`. No new packages.

## Rules that apply to every batch

- Every `POST /session` creates a new student. Never start a session proactively on page load. A `401 session_required` on a protected
  request is recovered once with `withSessionRetry`, except where a 401 means "new visitor" (see batch 4).
- AI calls (level test, practice, explain, cards, placement) start from a click, never from an effect. On 429, 502
  or 503 the typed text stays, and `Retry-After` is shown.
- A `409 skill_locked` gets no "Try again" button: retrying cannot help.
- AI output is labelled as AI-generated.
- Components stay at about 250 lines or less.

## Batches

Each batch is one pull request, merged only after the owner says so.

1. **Blockers and audit fixes.** Load the YouTube API and the `youtube-nocookie.com` player only on Play or a
   tutor or quiz timestamp. Keep the existing automatic video suggestion on `409 no_video_chosen`.
   AI labels on tutor answers and quiz; a 404 page;
   `/dev/ui` only in development; no retry on `skill_locked`; no `NaN` in the XP bar; security headers in
   `vercel.json`; `LessonPage` split; legal footer no longer adds a scroll to full-height screens.
2. **Start of the path.** Level test between the goal and the map (`POST /level-tests`, then submit), always with
   "Skip the test"; the level can be changed before `POST /goals`. Optional job posting on the goal screen.
   "Retake level test" on the map. The whole flow uses one session.
3. **Lesson.** Practice with AI review (`/skills/{id}/homework`, `/homework/{id}/submit`), "explain it back"
   (`/skills/{id}/explain`, gaps link to the video), "Added to your review cards" in the quiz, `practice_done` on
   the map.
4. **Coming back.** Today screen (`GET /me/today`) and card review (`/review/today`, `/review/{card_id}`,
   `/skills/{id}/cards`). Opening these screens must not create a session.
5. **Extras, first to be cut.** Skill passport with the public page `/p/:token`, "I already know some of this"
   (placement), tutor language list.
   - [x] Tutor language list (24 Dec)
   - [x] Skill passport: section on `/today` and the page `/p/:token` (24 Dec, reviewed)
   - [x] Placement: "I already know some of this" on the map (24 Dec, reviewed)

Batches 1-3 should be live before the pilot on 29 December. Feature freeze is 13 January.
