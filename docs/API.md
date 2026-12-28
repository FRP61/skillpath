# API

The full schema is [contract/openapi.json](../contract/openapi.json); a running server also serves it at `/docs`. On the
site the same paths are under `/api`.

A session is the `sid` cookie from `POST /session`. Endpoints marked **AI** can answer `429` or `503` with `Retry-After`.

## Session and account

| Endpoint | What it does |
|---|---|
| `POST /session` | Create an anonymous guest and set the cookie |
| `GET /me/progress` | XP, level and day streak (`tz` = your time zone) |
| `GET /me/today` | Progress, cards waiting and the next open skill |
| `DELETE /me` | Erase the student and all their data |
| `POST /me/passport`, `DELETE /me/passport` | Make or revoke the public link of proven skills |
| `GET /passports/{token}` | Public passport, no session needed |

## Goals and map

| Endpoint | What it does |
|---|---|
| `POST /level-tests` (AI) | Eight questions on a goal |
| `POST /level-tests/{test_id}/submit` | The level the answers show |
| `POST /goals` (AI) | Create a skill map for a goal, optionally from a job posting |
| `GET /goals/{goal_id}/roadmap` | Skills, prerequisites and progress |
| `POST /goals/{goal_id}/placement` (AI) | A short test to skip skills you know |
| `POST /placements/{placement_id}/submit` | Mark the skills with both answers right |

## Lesson

| Endpoint | What it does |
|---|---|
| `POST /skills/{skill_id}/videos/suggest` (AI) | Up to three lectures for a skill |
| `PUT /skills/{skill_id}/video` | Choose one |
| `GET /skills/{skill_id}/lesson` | The chosen video with its course and licence |
| `POST /skills/{skill_id}/tutor` (AI) | Ask about the video; answers cite timestamps |
| `POST /skills/{skill_id}/explain` (AI) | Review your own explanation |

## Checks and review

| Endpoint | What it does |
|---|---|
| `POST /skills/{skill_id}/quiz` (AI) | The quiz of a skill |
| `POST /quizzes/{quiz_id}/answer`, `/retry` | Answer a question; retry a failed quiz |
| `POST /skills/{skill_id}/homework` (AI) | A practice task |
| `POST /homework/{homework_id}/submit` (AI) | Review of the answer by criteria |
| `POST /skills/{skill_id}/cards` (AI) | Flashcards of a skill |
| `GET /review/today`, `POST /review/{card_id}` | Cards due, and "knew it" or not |

## Service

| Endpoint | What it does |
|---|---|
| `GET /health` | The server is up |
| `GET /ready` | The database answers; says if AI is `live` or `cache_only` |
