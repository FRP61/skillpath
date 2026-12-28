# Quiz, XP and skill completion (backend)

Role A. Spec: `docs/ru/MASTER_PLAN.md` E8 and E6.6. Same global constraints as the other plans.

## XP rules (E8.4, the table the frontend shows)

| Event | XP | Notes |
|---|---|---|
| Correct answer, first time | +10 | each question counts once; a second answer to the same question is ignored |
| Skill passed (at least 60% of the questions correct, all answered) | +50 | once per skill; the skill becomes `done` and skills that required only done skills become `open` |
| Level | `level = xp // 100 + 1` | linear on purpose: simple to explain and to show |
| Streak | consecutive local days with at least one XP event | counted in the user's time zone; the streak is alive until the end of today, so yesterday's streak is still shown today |

## Decisions

- Question types in v1: multiple choice (3-4 options) and true/false. Short answers need AI checking and wait for the homework work.
- The quiz is generated once per skill and stored. Correct answers are never sent before the student answers.
- Each question may carry a source number; the server turns it into a real timestamp from the transcript (same rule as the tutor).
- A quiz belongs to the video it was made from. If the student switches video before answering anything, a new quiz is made; after
  the first answer the quiz stays and the response names its `video_id`.
- A quiz can only be started for a skill that is open or done (409 `skill_locked` otherwise), so prerequisites cannot be skipped.
- Quiz XP is keyed by skill and question number, not by quiz, so retrying or switching video cannot pay a question twice.
- Answers of one student are processed one at a time (advisory lock), so completion and unlocking never miss a parallel answer.
- Every XP award is idempotent: a unique key per user, kind and reference.

## Tasks

### T10: game rules as pure functions
`level_for(xp)`, `xp_into_level(xp)`, `streak_days(days, today)`.
Tests: `test_level_steps_every_100_xp`, `test_streak_counts_consecutive_days_ending_today_or_yesterday`,
`test_streak_resets_after_a_missed_day`, `test_streak_across_midnight_depends_on_the_time_zone`, `test_empty_days_give_zero`.

### T11: quiz generation
Tables `quizzes` and `quiz_answers` (migration `0005`); `xp_events` comes with T12 (migration `0006`). `QuizOutput` validated (3-5 questions, option counts, valid correct
index, unique prompts). `POST /skills/{id}/quiz` creates or returns the quiz without answers.
Tests: rules of `QuizOutput`; `test_quiz_is_created_once_and_hides_correct_answers`; `test_quiz_needs_a_chosen_video` (409);
`test_quiz_source_numbers_become_real_timestamps`; other user's skill is 404; AI errors map to 502/503.

### T12: answers, XP, completion, progress
`POST /quizzes/{id}/answer`, `GET /me/progress?tz=`.
Tests: correct and wrong answers; a repeated answer earns nothing; XP is awarded once; passing marks the skill done and unlocks
dependent skills; failing does not; progress shows XP, level and streak; an invalid time zone is 400 `invalid_time_zone`.
