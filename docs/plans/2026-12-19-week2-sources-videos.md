# Week 2 backend plan: sources, videos, transcripts

Role A (backend). Frontend work for this week is role B and is not planned here. Spec: `docs/ru/ARCHITECTURE.md` sections 5-7,
`docs/ru/MASTER_PLAN.md` E5-E7. Global constraints are the same as in `2026-12-14-week1-foundation.md`.

## Decision: where the tutor gets the video text (closes `CONTEXT.md` open question 3)

- The tutor uses **only transcripts we load ourselves** from `seed/transcripts/*.vtt`, taken from open-licence courses
  (for example MIT OpenCourseWare, CS50). Licence and author are stored on the source and shown in the UI.
- We do not scrape YouTube. Video is only embedded with the official player.
- A timestamp is shown **only when a transcript segment backs it**. A video without a transcript can still be a lesson, but
  the tutor says "not from the source" and gives no timestamp. There is no mode that invents timestamps.
- Which sources go on the whitelist is a content decision for the team (`CONTEXT.md` question 2). The code and the seed format
  are ready first; the list is filled in `seed/sources.json`.

## Tasks

### W2-T1: Sources, videos, transcript tables and repositories
- Tables: `sources` (name, youtube_playlist_id, licence, url), `videos` (source_id, youtube_id unique, title, duration_seconds,
  embeddable, checked_at), `transcript_segments` (video_id, position, start_seconds, end_seconds, text), `skill_videos`
  (skill_id, video_id, chosen_by `ai`|`user`). Migration `0003`.
- Tests: `test_upsert_source_is_idempotent`, `test_upsert_video_updates_existing_youtube_id`,
  `test_transcript_segments_are_returned_in_order_and_replaced_on_reload`, `test_skill_video_is_unique_per_skill_and_cascades`.

### W2-T2: WebVTT parser
- Pure function `parse_vtt(text) -> list[Segment]` and `chunk_segments(segments, max_seconds)` (about 20-30 s per chunk).
- Tests: timestamps with and without hours; multi-line cues joined; tags like `<c>` and `<00:00:01.000>` removed; HTML entities
  decoded; cue numbers and `NOTE` blocks ignored; empty or garbage input gives `[]`; chunks never exceed the limit and keep order.

### W2-T3: Seed loader
- `seed/sources.json` (sources with their videos: youtube_id, title, duration, licence) validated by Pydantic; transcripts from
  `seed/transcripts/<youtube_id>.vtt`. Command `cd backend && uv run python -m app.seed`. Works offline (no YouTube key needed).
- Tests: `test_seed_loads_sources_videos_and_transcripts`, `test_seed_is_idempotent`, `test_seed_rejects_a_video_without_a_source`,
  `test_missing_transcript_file_loads_the_video_without_segments`.

### W2-T4: YouTube client
- `YouTubeClient(api_key, http)` with `playlist_videos(playlist_id)` (playlistItems + videos.list: duration, embeddable, privacy
  status). Uses `httpx`. Unavailable (private, deleted, not embeddable) videos are dropped. Responses cached in `videos`
  (`checked_at`) so a re-sync costs no quota.
- Tests with `httpx.MockTransport`: `test_playlist_videos_follows_pagination`, `test_duration_iso8601_is_parsed`,
  `test_private_deleted_and_non_embeddable_videos_are_marked_not_embeddable`, `test_api_error_raises_a_clear_error`,
  `test_fresh_cache_skips_the_api_call`.

### W2-T5: Video suggestion (AI ranks, never invents)
- Candidates come from the database (whitelisted, embeddable videos), never from the model. Output `VideoChoice(ranked: list[id+reason])`.
- Video titles and descriptions are data in delimiters. Ids the model returns that are not candidates are dropped; if nothing is
  left, the first candidates are used.
- `POST /skills/{id}/videos/suggest` (2-3 videos, own skills only) and `PUT /skills/{id}/video` (choose any embeddable whitelisted video; 409 `video_not_available` otherwise; the AI never overwrites
  a choice that is still valid).
- Tests: `test_model_cannot_pick_a_video_outside_the_candidates`, `test_no_valid_ranking_falls_back_to_first_candidates`,
  `test_suggest_for_another_users_skill_is_404`, `test_choose_video_not_in_the_whitelist_is_409`, `test_suggest_without_candidates_is_409`,
  `test_video_text_is_sent_inside_delimiters`.

### W2-T6: Lesson endpoint
- `GET /skills/{id}/lesson`: chosen video, licence/credit, `has_transcript`, own skills only. Contract regenerated.
- Tests: `test_lesson_returns_chosen_video_and_transcript_flag`, `test_lesson_without_chosen_video_is_409`, `test_lesson_of_other_user_is_404`.

## Tutor (E7), backend

Decisions: the tutor is stateless in v1 (one question, one answer; history comes later). No streaming in v1: the answer is a
validated JSON object and the server, not the model, turns excerpt numbers into timestamps. Retrieval is keyword scoring over
the transcript chunks (no embeddings, no new dependency).

### W2-T7: Retrieval
- Pure `retrieve(segments, question, k)`: lower-cased words of 3+ letters, common words ignored, rarer words score higher, only
  chunks with a score above zero, returned in time order.
- Tests: `test_retrieve_finds_the_chunks_that_share_rare_words`, `test_retrieve_returns_nothing_for_an_unrelated_question`,
  `test_retrieve_is_limited_to_k_and_keeps_time_order`, `test_retrieve_ignores_common_words_and_case`, `test_retrieve_handles_no_segments`.

### W2-T8: Tutor service and prompt
- Output `TutorAnswer(answer, sources: list[int])`. The model sees numbered excerpts (no times). The service keeps only numbers that
  exist, builds citations with the real start and end seconds, removes `[n]` markers that point nowhere, and sets `from_source`
  true only when at least one citation is valid. No excerpts (no transcript or no match): the answer says it is not from the video.
- Question, skill and excerpts go into the prompt inside delimiters, escaped, as data.
- Tests: `test_citations_carry_the_real_timestamps_of_the_excerpts`, `test_a_source_number_the_model_invented_is_dropped`,
  `test_answer_without_valid_citations_is_not_marked_from_source`, `test_no_transcript_means_no_timestamps_and_not_from_source`,
  `test_question_and_excerpts_are_sent_inside_delimiters_and_escaped`, `test_markers_pointing_nowhere_are_removed_from_the_answer`.

### W2-T9: Endpoint and limits
- `POST /skills/{id}/tutor` with `{question}` (3-500 characters after trimming). Needs a chosen video (409 `no_video_chosen`),
  own skills only (404), session (401). Each answered question is stored in `tutor_messages` (migration `0004`).
- Limit: at most 30 answered questions per user per hour, then 429 `rate_limited` with `Retry-After`.
- Tests: `test_tutor_answers_with_citations`, `test_question_length_is_limited_with_422`, `test_tutor_of_other_users_skill_is_404`,
  `test_tutor_without_chosen_video_is_409`, `test_tutor_requires_a_session`, `test_rate_limit_returns_429_with_retry_after`,
  `test_ai_errors_map_to_503_and_502`, `test_failed_answers_do_not_count_against_the_limit`.

## Review Focus
1. A video the AI picked that is not in the whitelist, or not embeddable: impossible (T5).
2. Prompt injection through video titles or descriptions (T5).
3. Transcript from a file with weird encoding or huge size: size limit, UTF-8 with replacement (T2, T3).
4. YouTube quota exhausted or key missing: the lesson still works from the database (T4, T6).
5. Transcript text can contain `<` and `>` (the parser decodes `&lt;`). When it goes into a prompt (tutor, digest), escape it with
   `html.escape` inside a delimited block, like the goal text. Official subtitles only: YouTube auto-captions repeat lines (T2 merges
   only identical neighbours).
