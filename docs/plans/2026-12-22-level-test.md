# Level test before the skill map

Approved by the owner on 22 Dec 2026 (option A). Backend only; the screen is role B (`docs/ru/FOR_ARTUR.md`).

## Rules

1. `POST /level-tests {text}` gives 8 multiple-choice questions on the goal: 4 basic, then 4 harder. Right answers are never sent.
   The model names the right answer as text and the server mixes the options.
2. An unanswered test of the same goal (any case or spacing) is returned again, without a new AI call.
3. `POST /level-tests/{id}/submit {answers}` returns `correct`, `total`, `level`: 5 or more right is `some`, else `beginner`.
4. It also returns `current_level`: the level of the student's newest map for this goal, or null. The app offers a new map when it differs.
5. Answers that do not fit the test are 400 `invalid_answer`; a second submit is 409 `already_submitted`.
6. After a submit, asking again makes a new test. A question of the last 3 tests repeated word for word is rejected
   and the model is asked again (a reworded one can still pass).
7. A test belongs to its student: no session is 401, another student gets 404.
8. The goal text is data inside delimiters in the prompt.
9. The test is optional: no XP, no change to goals or skills. `POST /goals` stays as it is and takes the level the student confirms.
10. "Delete my data" erases the tests. The test has its own hourly AI cap.

Not included: the job posting is not used for the questions; the demo warm-up (`app.warm`) does not take the test.

## Steps

1. Tests in `backend/tests/test_level_test.py` -> they fail.
2. Model, migration 0013, prompt, output schema, repository, service, router -> tests pass.
3. Regenerate `contract/openapi.json` and the typed client -> CI checks pass.
4. Check with a real model on a local database: questions are sensible, the right option is not always first, a retake differs.
