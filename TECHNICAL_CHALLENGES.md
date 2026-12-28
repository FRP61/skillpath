# Technical Challenges

Problems we hit during the build and how they were solved. The full journal is in [PROGRESS.md](PROGRESS.md).

## AI

### 1. A tutor that cannot invent timestamps
Models make up plausible times. The server therefore gives the model numbered excerpts of the official subtitles; the
model returns only numbers, and the server turns them into real times, so every clickable timestamp comes from the
subtitles. A marker that points nowhere is removed.

### 2. The tutor quoted where a term was named, not where it was explained
Keyword search picked the sentences that repeated the term. A lecturer often names a topic and explains it just after,
without saying the name again. Each matching excerpt now brings the one that follows it.

### 3. A level test that gave itself away
With a real model the right option sat mostly in one position, one answer number pointed at a wrong option, and a retake
repeated all eight questions. The model now writes the right and wrong answers as text, the server mixes them, and a
retake with a question repeated word for word is rejected.

### 4. Free AI limits
All calls go through one gateway: fallback between Gemini and Groq, validated output, a database cache keyed by prompt
version, shared budgets, and a cache-only demo mode.

## Content

### 5. The AI only ever saw the same 40 lectures
When the whitelist grew, the first 40 videos by name were offered for every skill. Candidates are now chosen by
closeness to the skill, including what the lecture's subtitles say: titles such as "Et Cetera" hide the content.

### 6. A lecture offered for a subject we do not teach
A marketing skill could get a psychology lecture. The model may now answer that nothing fits, the lesson says so, and the
start page offers courses we actually have instead of a free-text goal.

## Backend and database

### 7. A migration edited after it was applied
The hosted database still had the first draft of a table. A new migration repaired it, and the rule "never edit an
applied migration" was added.

### 8. Tests against a remote database hung
They moved to a local Postgres (seconds instead of minutes), the same setup as CI.

### 9. Two questions passing the hourly limit together
A per-user lock in the database serialises them.

### 10. A search that became ten times slower with one more word
Postgres keeps 32 compiled regular expressions. A long skill description passed that, so the subtitle search is capped.

### 11. A health check that would keep the database awake
A check that queried the database would have stopped the free database from sleeping. `/health` does not touch it;
`/ready` does, at most every five seconds.

## Frontend

### 12. YouTube set cookies before anyone pressed Play
Loading the player API was enough, even with the privacy-enhanced host. The lesson now shows a cover and loads nothing
from YouTube until Play or a timestamp is selected.

### 13. A review saved twice on a bad connection
The browser can repeat a request. A card that is not due yet is no longer moved by a second request.

### 14. A passport page that broke the player
The public passport sends `no-referrer`, and the YouTube player does not start in such a page, so links from it into the
app load a fresh page.
