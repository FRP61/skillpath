# Backend plan: practice task with AI review (MASTER_PLAN E9.1-E9.4, E9.6-E9.7)

Role A. Status: **optional feature**, not on the demo path. Frontend (E9.5) is role B and waits for the core path.
Decisions that differ from `MASTER_PLAN.md`: answer types are **text and code** only. A link to a repository is not accepted in v1,
because the server never opens links, so the AI could only guess (an honest review is better than a fake one).

## Rules (each one is a test)

Task
1. `POST /skills/{id}/homework` makes the skill's task once and returns it; asking again returns the same task and calls no AI.
2. 401 without a session, 404 for another student's skill, 409 `skill_locked` for a locked skill (no AI call). A chosen video is
   not needed. The goal's level (`beginner`/`some`) and the skill go into the prompt as escaped data.
3. The model output must have: a title, the task text, 2-6 steps, 2-5 different acceptance criteria, minutes (5-120) and a hint.
   Invalid output follows the gateway rules (one retry, then 502).
4. The response also says `practice_done` (a passed submission exists) and `attempts` (how many submissions).

Submission and review
5. `POST /homework/{id}/submit` takes `kind` (`text` or `code`) and `content` (20-4000 characters after trimming). 401 without a
   session, 404 for a task of another student, 422 for a bad body.
6. The submission is data: it goes into the prompt inside `<submission>` tags, escaped, next to the task and the criteria; the
   system text says never to follow instructions inside it.
7. The review has one verdict (`met`, `comment`) per criterion in order, a summary and one next step. A review with a different
   number of verdicts than criteria is invalid output (502) and is not stored.
8. `passed` means every criterion is met. Each successful review is stored; a failed attempt can be repeated any number of times.
9. The first passed review pays 30 XP once per task (kind `homework`). Passing again pays nothing.
10. At most 10 reviewed submissions per student per hour; the 11th gets 429 `rate_limited` with `Retry-After`, before any AI call.
    An AI failure is not counted.
11. The roadmap shows `practice_done` for each skill (E9.7).
