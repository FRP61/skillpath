# Demo mode and the demo path

Goal: the demo for the judges must not depend on AI providers (free limits, outages). The app already serves answers that are
in the cache when no provider is configured; this document says how to fill the cache and how to check it.

## The demo path (the script of the video)

1. Type the goal **Computer Vision Engineer**, level **beginner**: a skill map appears.
2. Open a skill: a video from the whitelist (CS50, with a licence credit).
3. Ask the tutor one of the questions below: the answer cites a minute of the lecture and the player jumps to it.
4. Open the quiz of the skill and answer: XP and the next skill unlock.

The questions are in `seed/demo.json` (they are part of the script: only questions that were warmed are served without AI).

| Video | Questions |
|---|---|
| CS50 AI, lecture 5 (neural networks) | How does a convolution work on an image? / What is backpropagation? |
| CS50P, lecture 0 | What is a variable? / What does a function do? |
| any other video | What is the main idea of this lecture? / Can you give a simple example? |

Each question is warmed in English and in Ukrainian (`languages` in the file). Video suggestions need no warming to work: without AI the app offers the candidates in their own order, and cannot say that none of them fits.

## Fill the cache (needs working providers, once, after the data is final)

```bash
cd backend
DATABASE_URL=<the database the demo will use> uv run python -m app.warm
```

The command walks the path above like a viewer, in learning order: it takes the open skills, passes each quiz (so the next skill opens, as it does for the viewer) and continues with the skills that opened, up to `skills` per goal in `seed/demo.json`. It fails with a clear message if fewer skills can be reached. It prints `AI live: cache filled`. The students it creates are
removed; the cached answers stay (the cache is shared by all students). Warm again after anything that changes a prompt, the
whitelist, the videos or the subtitles: the cache keys include them.

## Check that the demo works without AI

Start the same command with the providers off (empty `AI_MODELS`):

```bash
DATABASE_URL=<...> AI_MODELS= uv run python -m app.warm
```

It must print `AI off: the whole path was served from the cache`. If a step fails, the message names it (for example
`tutor failed: 503 ai_unavailable`): that question was not warmed.

## Before the demo: do not change the data

The cache keys include the whitelist videos, the subtitles and the prompts. **Do not run `python -m app.seed` (or change the playlists, subtitles or prompts) after warming**; if you must, warm again. Run the check above after the last change.

## Demo mode on the server

Set `AI_MODELS` to an empty value in the Render dashboard (keep the keys; Render does not read a `.env` file, so the empty value is used as it is). Locally, pass `AI_MODELS=` explicitly: if the variable is not set at all, the root `.env` is read and AI stays on. `GET /ready` then answers `"ai": "cache_only"`, and a goal,
question or quiz that is not in the cache gets `503 ai_unavailable` (the frontend shows the "try again" message). To go back to live
AI, set `AI_MODELS` again. The frontend can show a "demo mode" notice when `/ready` says `cache_only`.

## Limits

- A goal text, a question or a language that was not warmed is not served in demo mode: stick to the script.
- The cache is keyed by the prompt text, the whitelist videos and the subtitles. Change any of them and warm again.
- Answers come from the cache as they were generated; the tutor's timestamps were checked against the transcript at that time.
