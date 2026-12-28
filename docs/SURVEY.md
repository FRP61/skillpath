# Student pilot: consent text, questions, numbers

Goal (`docs/ru/MASTER_PLAN.md` E15.10): 5-10 real students try SkillPath once, we get **one quote and one number** for the video and the
Devpost description (criterion Impact and theme fit). Start in week 2 (from 29 Dec), finish before the feature freeze (13 Jan).

## What we collect (and what we do not)

- The app sees an anonymous student: a random id in a cookie. No name, no email, no login.
- `cd backend && uv run python -m app.report` prints only totals: students, goals, skills passed, quiz answers, tutor questions,
  XP, returning students (answered quizzes on 2+ different days). It prints no ids and no text.
- The goal text the student types is stored (it is needed for the skill map). Tutor questions are **not** stored as text.
- The survey answers go to the team's own form (not to the app) and are only used for the quote and the number.

## Consent text (show it before the student starts)

> SkillPath is a student project for the Cosmo Hacks 2026 hackathon. You will try it for about 15 minutes.
> We do not ask for your name or email. The app stores a random id in a cookie, the learning goal you type, your
> quiz answers, XP, progress, flashcard reviews and practice answers. We do not store your tutor questions, only how many you asked.
> AI models (Google Gemini and Groq) process your goal, questions and practice answers to write the skill map,
> answers, quizzes and reviews. On the free Gemini plan Google may use that text to improve its products and people
> may read it, so **please do not type any personal or secret information**. Videos play through YouTube, which
> follows its own privacy policy. You can erase everything linked to your id at any time with "Delete my data"
> in the app, and we delete all student data by 28 February 2027. Full text: the Privacy and Terms links in the app.
> At the end we ask 4 short questions. With your OK we may quote one sentence **without your name** in the project video
> and description. You can stop at any time. Do you agree?

If a student is under 18, do not run the pilot with them (the hackathon division is College+).

## Questions (4, in the form)

1. What did you want to learn? (one line)
2. Did you finish at least one quiz? (yes / no / the app broke)
3. How much would you use it again for real studying? (1 = never, 5 = every week)
4. One sentence: what was useful or annoying? (optional quote, tell us if we may use it without your name)

## How to run it

1. Give each student the live link. Sit with them (call or in person) and do not help unless the app is stuck: note where it got stuck.
2. After the session, copy their answers into a private sheet (not in the repository).
3. Before the freeze run the report command against the production database and write the numbers into `docs/DEVPOST.md`.
4. The number we put in the video must be the real one from the report or the form. If only 3 students came, say 3.
