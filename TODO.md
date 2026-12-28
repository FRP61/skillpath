# What is left

Submission closes on Devpost on **18 January 2027, 16:00 CST** (00:00 on 19 January in Kyiv). Our own target is
16 January, with a feature freeze on 13 January.

## Urgent: required by the hackathon

- [ ] Devpost: both members on one project, division and country set for each, both in the Discord server.
- [ ] Devpost: read the filled draft together and press **Submit**.
- [ ] Workshop attendance forms or takeaways (3 bonus points per workshop), due at the same deadline.

## Before the pilot

- [ ] Pilot with real students aged 18 or older ([docs/SURVEY.md](docs/SURVEY.md)), then
  `uv run python -m app.report --since <time the pilot started>`.
- [ ] A contact email for data questions, in the privacy policy and the survey consent.
- [ ] Refresh the YouTube data (`uv run python -m app.seed`) by 10 January.
- [ ] Warm the demo cache on the production database (`uv run python -m app.warm`) and check it with AI off.
- [ ] Check the live site in Safari, Firefox and on a real phone.

## Decide

- [ ] A licence for our own code (there is none yet, so all rights are reserved).

## Nice to have

- [ ] Bind lectures to the chosen course: general skills can still get a lecture from another course.
- [ ] A dependency licence check.

## After the hackathon

- [ ] Delete student data and the AI cache by 28 February 2027.
