# Security Policy

SkillPath is a non-commercial student project built for a hackathon. It is not a production service.

## Reporting a vulnerability

Open a [GitHub issue](https://github.com/FRP61/skillpath/issues) that says you found a security problem, **without the
details or any personal data**, and one of the two maintainers will ask you for them privately. If the repository shows a
*Report a vulnerability* button on its Security tab, use that instead.

## Supported versions

Only the current `main` branch and the site deployed from it.

## What is implemented

### Sessions
- No accounts and no passwords. A guest gets a random id in the `sid` cookie, signed with HMAC-SHA256 and compared in
  constant time. The cookie is `HttpOnly`, `SameSite=Lax` and `Secure` behind HTTPS.
- Every object (goal, skill, quiz, card, task) is read through its owner: another student's id answers "not found".
- A skill passport is public only to people who have its link (a random 256-bit token); it can be revoked at any time.

### Secrets
- Keys live in environment variables only. `.env` is git-ignored, and a test scans the tracked text files (except the
  subtitles and the lock file) for keys, tokens and database URLs with passwords.
- The browser never receives an AI or YouTube key. The server refuses to start without its required settings.

### AI and untrusted text
- Goals, job postings, questions, answers and subtitle text are escaped and put inside delimiters in every prompt, which
  tells the model to treat them as data.
- Model output is validated against a schema. The model picks videos and tutor sources by number from a list the server
  made, so a video link or a clickable timestamp always comes from our data. The text of an answer is still the model's
  own words.

### Abuse and network
- Hourly, daily and per-task budgets for AI calls, a limit of 30 tutor questions per student per hour, and a cap on AI
  requests in flight (3 per student, 12 in total).
- CORS accepts only listed origins; a wildcard is rejected at start-up.
- The website sends a Content Security Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and a
  `Permissions-Policy` that turns off camera, microphone and location (`frontend/vercel.json`).
- The app logs the method, path, status, duration and a request id, never request bodies. For a database error it logs
  the error type and code, not the database's message, which can quote stored text.

## Known limitations

- Anyone can start a guest session, and the AI budgets are shared, so a hostile visitor could use up the hour's budget
  for everybody. Cached answers keep working.
- A passport link is a secret in a URL: it stays in the browser history of whoever opened it.
- Other unexpected errors, and failures of the AI providers, are logged with their messages.
- Dependencies have not had a formal security or licence audit.
- No penetration test has been done.
