import html
import re

from app.repositories.sources import SegmentIn

TIME = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})")
TIMING = re.compile(r"(\S+)\s*-->\s*(\S+)")
# Real cue tags only: <c>, </c>, <v Name>, <00:00:01.000>. A plain "a < b" is text.
TAG = re.compile(r"</?[A-Za-z][^<>]*>|<\d{1,2}:\d{2}[^<>]*>")
SKIPPED_BLOCKS = re.compile(r"(WEBVTT|NOTE|STYLE|REGION)(\s|$)")


def _seconds(value: str) -> float | None:
    match = TIME.fullmatch(value)
    if not match:
        return None
    hours, minutes, seconds, millis = match.groups()
    if int(minutes) > 59 or int(seconds) > 59:
        return None
    return (
        int(hours or 0) * 3600 + int(minutes) * 60 + int(seconds) + int(millis.ljust(3, "0")) / 1000
    )


def _clean(lines: list[str]) -> str:
    text = html.unescape(TAG.sub("", " ".join(lines))).replace("\xa0", " ")
    return " ".join(text.split())


def parse_vtt(text: str) -> list[SegmentIn]:
    """Parse WebVTT (and SRT-like) text into timed segments. Garbage input gives []."""
    segments: list[SegmentIn] = []
    for block in re.split(r"\n\s*\n", text.replace("\r\n", "\n").replace("\r", "\n")):
        lines = block.strip().split("\n")
        if not lines[0] or SKIPPED_BLOCKS.match(lines[0].lstrip("\ufeff")):
            continue
        timing_index = next((i for i, line in enumerate(lines) if "-->" in line), None)
        if timing_index is None:
            continue
        timing = TIMING.match(lines[timing_index].strip())
        start, end = (
            (_seconds(timing.group(1)), _seconds(timing.group(2))) if timing else (None, None)
        )
        cue_text = _clean(lines[timing_index + 1 :])
        if start is None or end is None or end < start or not cue_text:
            continue
        if segments and segments[-1].text == cue_text:  # rolling captions repeat the same line
            segments[-1].end_seconds = max(segments[-1].end_seconds, end)
        else:
            segments.append(SegmentIn(start, end, cue_text))
    return segments


def chunk_segments(segments: list[SegmentIn], max_seconds: float = 30) -> list[SegmentIn]:
    """Merge neighbouring segments into chunks of at most max_seconds (one long cue stays whole)."""
    chunks: list[SegmentIn] = []
    for segment in sorted(segments, key=lambda s: s.start_seconds):
        last = chunks[-1] if chunks else None
        if last and max(segment.end_seconds, last.end_seconds) - last.start_seconds <= max_seconds:
            last.end_seconds = max(last.end_seconds, segment.end_seconds)
            last.text = f"{last.text} {segment.text}"
        else:
            chunks.append(SegmentIn(segment.start_seconds, segment.end_seconds, segment.text))
    return chunks
