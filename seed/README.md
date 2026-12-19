# Seed data

Whitelisted sources, their videos and transcripts. Load with `cd backend && uv run python -m app.seed`
(needs `DATABASE_URL`; safe to run again).

## `sources.json`

```json
{
  "sources": [
    {"key": "mit-ocw-6-s191", "name": "MIT OpenCourseWare", "licence": "CC BY-NC-SA 4.0",
     "url": "https://ocw.mit.edu/...", "youtube_playlist_id": null}
  ],
  "videos": [
    {"source": "mit-ocw-6-s191", "youtube_id": "VIDEO_ID", "title": "Lecture title",
     "duration_seconds": 3000, "embeddable": true}
  ]
}
```

- `licence` is shown in the app with the author. Add a source only if its licence allows our use; check it, do not guess.
- Every video names an existing source `key`. `youtube_id` must be unique.

## `transcripts/<youtube_id>.vtt`

Official subtitles of the video in WebVTT or SRT form (no scraping of YouTube). Optional: a video without a transcript is
still a lesson, but the tutor then gives no timestamps for it. Files over 5 MB are rejected.
