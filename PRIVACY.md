# Privacy Policy

Last updated 28 December 2026. The same text is on the site at
[/privacy.html](frontend/public/privacy.html); change both together.

SkillPath is a non-commercial student project made for the Cosmo Hacks 2026 hackathon. It is run by its two authors,
who can be reached through [GitHub issues](https://github.com/FRP61/skillpath/issues).

## What we keep

- A random anonymous id, stored in one cookie named `sid` (needed for the app to work, lasts one year). No name, no
  email, no password.
- What you type or do in the app: your learning goal and level, which skills are open or done, quiz answers, XP and
  streak, flashcard reviews (missed quiz questions become cards), and the practice answers (text or code) you submit, with the AI review of each.
- If you take the level test or the "I already know some of this" test, we keep the goal and the test questions, even if
  you do not finish it or create a skill map afterwards.
- If you paste a job posting, we keep only a fingerprint (hash) of it with your goal, not the text. What you write to
  explain a skill is not stored.
- If you create a skill passport, anyone with its link can see the name you chose (optional), your goal texts, the skills
  you proved with the date and quiz score, a mark for passed practice, your level and XP, until you revoke the link or
  delete your data. Do not put
  personal details into a goal you share.
- We count your tutor questions but do not store their text.
- Technical logs of requests (time, path, status, a request id, and, at our hosts, your IP address and browser type),
  kept for a short time.
- Answers written by AI (skill maps, tutor answers, quizzes) are kept in a shared cache so the same question is not asked
  twice. It is not linked to your id, but it can contain parts of what you wrote. Your practice answers are not put in it.

## Who else sees it

- **AI providers (Google Gemini and Groq).** Your goal (and any job posting you paste), tutor questions, explanations,
  practice answers and short excerpts of lesson transcripts are sent to them to write your skill map, answers, quizzes
  and reviews. On the free Gemini plan Google may use what is sent to improve its products, and people may read it.
  **Do not type personal, secret or confidential information.**
- **YouTube.** Lessons use the official YouTube player. It loads in privacy-enhanced mode when you select Play or a video
  timestamp. YouTube may set cookies and collect data as soon as the player starts loading, even if playback never
  begins, under the [Google Privacy Policy](https://policies.google.com/privacy) and the
  [YouTube Terms of Service](https://www.youtube.com/t/terms). This app uses YouTube API Services.
- **Hosting.** Vercel (website), Render in Frankfurt (API) and Neon in London (database). Some providers process data
  outside the EU and the UK, including in the United States, under their own transfer safeguards.

## Why we use your data, and your rights

We use it only to run the app you chose to use and, with your consent, to learn from the pilot. You can withdraw consent
at any time by deleting your data. You have the right to access, correct and erase your data, to object to its use, and
to complain to your data protection authority. The operators are the two student authors of this repository.

## Your choices

- Use **Delete my data** in the app to erase everything linked to your anonymous id at once. Because we do not know who
  you are, we cannot find your data for you: the delete action works from the browser where you used the app.
- Stop using the app at any time. We delete all student data, including the shared cache of AI answers, at the latest on
  28 February 2027.
- For other questions about your data, open an issue (do not put personal data in a public issue).

## Who it is for

The app is meant for people aged 18 or older. Please do not use it if you are younger.
