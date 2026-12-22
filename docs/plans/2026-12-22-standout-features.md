# Backend plan: three features that make SkillPath stand out

Role A (backend). Screens are role B. Each rule is one test.

## 1. Map from a job or internship posting

1. `POST /goals` takes an optional `job_posting` (40-4000 characters after trimming; blank means none).
2. With a posting, the prompt carries it escaped inside `<job_posting>` tags, the system text says it is data and asks for the skills
   the posting requires. Without a posting the prompt is exactly the old one (the warmed demo cache stays valid).
3. The posting is part of the AI cache key. The posting itself is not stored, only its SHA-256 with the goal (migration 0011),
   so the double-submit check can tell two postings apart.
4. Two quick identical submits make one goal; the same title with another posting makes a second goal.

## 2. Explain it back

5. `POST /skills/{id}/explain` takes `explanation` (40-2000 characters after trimming). 401 without a session, 404 for another
   student's skill, 409 `skill_locked` for a locked skill, 409 `no_video_chosen` without a video. It counts as an AI request
   (slot and its own hourly cap).
6. The prompt carries the skill, the video title, numbered transcript excerpts and the explanation, all escaped, as data.
7. The answer is a verdict (`solid`, `partly`, `off`), up to 5 things the student got right, up to 5 gaps and one next step.
8. A gap may name an excerpt number; the server turns it into the real time (`start_seconds`), an unknown number gives null.
9. The review is not stored and not put in the shared cache.

## 3. A wrong answer becomes a review card

10. The first wrong answer to a quiz question adds a card to that skill (front: the question; back: the right option and the
    explanation, at most 300 characters), due in one day. The answer says `review_card_added: true`.
11. A right answer, a repeated answer, or the same question missed again adds nothing.
12. Such cards do not stop the skill's AI deck from being made later; the deck then shows both.

## 4. Skill passport

13. `POST /me/passport` (optional `name`, at most 60 characters) makes a secret link token once; calling it again keeps the token and updates the name.
14. `GET /passports/{token}` needs no session and shows the name, level, XP and, per goal, only skills with evidence: a passed quiz (date and score) or passed practice. No answers, no submission text, no ids. Unknown token: 404.
15. `DELETE /me/passport` revokes the link; `DELETE /me` removes it too.

## 5. Skip what you already know

16. `POST /goals/{goal_id}/placement` makes, once per goal, 2 questions for each of the first 6 skills not done yet; correct answers are not sent. Own goal only (404); 409 `nothing_to_place` when every skill is done. It is an AI request with its own hourly cap.
17. A model reply without exactly 2 questions per skill is invalid output (retried by the gateway, then 502).
18. `POST /placements/{id}/submit` takes one choice per question (400 `invalid_answer` otherwise), works once (409 `already_submitted`), only for the owner (404).
19. A skill is skipped when both its answers are right and it is open (its requirements are done, counting skills skipped just before). It becomes done and unlocks the next ones. No XP.
20. Skipped skills are not "passed": they are not in the passport, and `app.report` counts them separately.
