# Seed data

Whitelisted sources, their videos and transcripts. Load with `cd backend && uv run python -m app.seed`
(needs `DATABASE_URL`; safe to run again). With `YOUTUBE_API_KEY` set, the command also reads the playlist of every
source that has a `youtube_playlist_id` (stored in the database, checked again only after 24 hours) and then attaches every
subtitle file in `transcripts/` to its video.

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

## Where the files in `transcripts/` come from

The 17 files for CS50P (lectures 0-9) and CS50 AI (lectures 0-6) are the official subtitles published by CS50 (Harvard) at
`cdn.cs50.net`, licensed under CC BY-NC-SA 4.0 (<https://cs50.harvard.edu/python/license/>). Credit: CS50, Harvard University.
A file was kept only when the last subtitle ends within a few seconds of the end of the YouTube video (the same recording), so a
timestamp never points into a different version of a lecture. Do the same check for any new file.

The MIT OpenCourseWare sources have videos but no timestamped transcripts (PDF or none), so their lessons have no timestamps.
