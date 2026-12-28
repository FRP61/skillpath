# What is left

Submission closes on Devpost on **18 January 2027, 16:00 CST** (00:00 on 19 January in Kyiv). Our own target is
16 January, with a feature freeze on 13 January.

## Urgent: required by the hackathon

- [ ] Demo video, 2–3 minutes, opening with "We compete in the College/University division"; the judges must be able to
  open it without signing in.
- [ ] Devpost: both members on one project, division and country set for each, both in the Discord server.
- [ ] Devpost text from [docs/DEVPOST.md](docs/DEVPOST.md), with its placeholders filled by real numbers or removed.
- [ ] Add the video link to the README.
- [ ] Workshop attendance forms or takeaways (3 bonus points per workshop), due at the same deadline.

## Before the pilot and the video

- [ ] Pilot with real students aged 18 or older ([docs/SURVEY.md](docs/SURVEY.md)), then
  `uv run python -m app.report --since <time the pilot started>`.
- [ ] A contact email for data questions, in the privacy policy and the survey consent.
- [ ] Refresh the YouTube data (`uv run python -m app.seed`) by 10 January.
- [ ] Warm the demo cache on the production database (`uv run python -m app.warm`) and check it with AI off.
- [ ] Check the live site in Safari, Firefox and on a real phone.

## Known gaps

- [ ] The privacy policy (both copies) does not mention that level tests keep the goal and questions, that AI reviews of
  practice are stored, or that the public passport marks a passed practice.
- [ ] Application request logs are never written (logging is not configured), and error tracebacks can contain student
  text (`hide_parameters` is not set on the database engine).

## Decide

- [ ] A licence for our own code (there is none yet, so all rights are reserved).

## Nice to have

- [ ] Bind lectures to the chosen course: general skills can still get a lecture from another course.
- [ ] A dependency licence check.

## After the hackathon

- [ ] Delete student data and the AI cache by 28 February 2027.
