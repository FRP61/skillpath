# GDPR and compliance

The team's own working notes for a student proof of concept, **not legal advice**. A real service (real users, money,
pupils) needs a lawyer and a legal entity as the operator. Related: [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md).

## 1. Principles (Art. 5)

| Principle | How it is met |
|---|---|
| Minimisation | No name or email. A job posting is stored only as a hash; explanations and tutor question texts are not stored |
| Purpose limitation | Data is used to run the app and, with consent, to learn from the pilot. No ads, no sale |
| Storage limitation | Everything is deleted by 28 February 2027 at the latest (a manual step, see section 8) |
| Integrity | Signed cookie, ownership checks, secrets outside the repository ([SECURITY.md](SECURITY.md)) |
| Transparency | Privacy policy and terms on the site; AI output is labelled on screen |

## 2. Legal basis (Art. 6) and children (Art. 8)

Use of the app at the student's request and consent for the pilot; consent is withdrawn by deleting the data. The `sid`
cookie is strictly necessary. The app is for people aged 18 or older; there is no age check beyond that statement, and the
pilot must not include school pupils.

## 3. Data subject rights (Art. 12–22)

- **Erasure:** *Delete my data* (`DELETE /me`) removes goals, progress, answers, cards, practice and the passport.
  The shared AI cache is not linked to a student and is not touched by it.
- **Access, correction, portability:** there is no export button. The student is anonymous, so a request cannot be tied to
  data without the browser that holds the cookie.
- **Automated decisions:** quiz and practice results only affect the student's own progress in the app.

## 4. Records of processing (Art. 30)

| Activity | Data | Kept until |
|---|---|---|
| Guest session | Random id, signed cookie | Deletion by the student, or 28 February 2027 |
| Learning progress | Goal, level, level and placement test questions, skills, answers, XP, card reviews, practice answers and their AI reviews | Same |
| Skill passport | Optional name, secret token | Same, or until revoked |
| AI cache | Generated maps, answers and quizzes, not linked to a student | 28 February 2027 |
| Logs | Method, path, status, request id and errors in the app; IP and browser type at the hosts | Short, per provider |

## 5. Processors (Art. 28) and transfers (Chapter V)

| Provider | Role | Location |
|---|---|---|
| Vercel | Website and `/api` proxy | Includes the United States |
| Render | API | Frankfurt |
| Neon | Database | London |
| Google (Gemini API) | AI | Includes the United States |
| Groq | AI (fallback) | United States |

Transfers rely on each provider's own safeguards. **No data processing agreement has been signed or reviewed by the
team**, and Groq's data terms have not been checked. On Gemini's free tier Google may use what is sent to improve its
products, which the privacy policy says plainly.

## 6. Security (Art. 32), breaches (Art. 33–34), privacy by design (Art. 25)

Measures are listed in [SECURITY.md](SECURITY.md). There is no formal breach procedure: the maintainers would take the
site down, rotate keys and publish a notice in the repository. A real service needs the 72-hour process.

## 7. Other rules

- **EU AI Act (transparency):** the tutor, quiz and reviews are labelled as AI and may be wrong.
- **Course licences:** CC BY-NC-SA. The course and its licence are shown on each lesson; no ads, payments or sale while these
  courses are used.
- **YouTube API Services:** official player, the notice and links in the app. Stored API data must be refreshed at least every
  30 days; this is a manual step (`python -m app.seed`).

## 8. Operator to-do before launch

- [ ] A contact email for data requests (today: GitHub issues only).
- [ ] Confirm the Neon region in its console.
- [ ] Read and accept each provider's data processing terms, including Groq.
- [ ] Refresh the YouTube data every 30 days.
- [ ] Run a dependency licence check.
- [ ] After judging and by 28 February 2027: delete the users and the AI cache from the database.
