from app.repositories.sources import SegmentIn
from app.sources.vtt import chunk_segments, parse_vtt


def test_timestamps_with_and_without_hours_and_with_comma_milliseconds():
    text = """WEBVTT

00:01.500 --> 00:03.000
no hours

01:00:05.250 --> 01:00:07,500
with hours and a comma
"""
    assert parse_vtt(text) == [
        SegmentIn(1.5, 3.0, "no hours"),
        SegmentIn(3605.25, 3607.5, "with hours and a comma"),
    ]


def test_multi_line_cues_are_joined_and_cue_settings_and_ids_are_ignored():
    text = """WEBVTT

intro
00:00:00.000 --> 00:00:04.000 align:start position:0%
first line
second line
"""
    assert parse_vtt(text) == [SegmentIn(0.0, 4.0, "first line second line")]


def test_tags_entities_and_extra_spaces_are_cleaned():
    text = """WEBVTT

00:00:00.000 --> 00:00:02.000
<v Speaker>Tom &amp; Jerry</v> <c.yellow>are</c> <00:00:01.000>here&nbsp;now
"""
    assert parse_vtt(text) == [SegmentIn(0.0, 2.0, "Tom & Jerry are here now")]


def test_note_style_blocks_and_empty_cues_are_ignored():
    text = """WEBVTT

NOTE this is a comment
00:00:00.000 --> 00:00:01.000

STYLE
::cue { color: red }

00:00:02.000 --> 00:00:03.000
<c></c>

00:00:04.000 --> 00:00:05.000
kept
"""
    assert parse_vtt(text) == [SegmentIn(4.0, 5.0, "kept")]


def test_consecutive_duplicate_cues_are_merged_into_one():
    text = """WEBVTT

00:00:00.000 --> 00:00:02.000
same words

00:00:02.000 --> 00:00:04.000
same words

00:00:04.000 --> 00:00:06.000
other words
"""
    assert parse_vtt(text) == [
        SegmentIn(0.0, 4.0, "same words"),
        SegmentIn(4.0, 6.0, "other words"),
    ]


def test_empty_and_garbage_input_give_no_segments():
    assert parse_vtt("") == []
    assert parse_vtt("not a subtitle file\nat all") == []
    assert parse_vtt("WEBVTT\n\n99:99 --> nonsense\ntext") == []


def test_chunks_never_exceed_the_limit_keep_order_and_join_text():
    segments = [SegmentIn(i * 10.0, i * 10.0 + 10.0, f"s{i}") for i in range(7)]  # 70 s

    chunks = chunk_segments(segments, max_seconds=30)

    assert [c.text for c in chunks] == ["s0 s1 s2", "s3 s4 s5", "s6"]
    assert all(c.end_seconds - c.start_seconds <= 30 for c in chunks)
    assert chunks[0].start_seconds == 0.0 and chunks[-1].end_seconds == 70.0


def test_a_single_long_segment_is_kept_whole_and_empty_input_gives_nothing():
    long = SegmentIn(0.0, 90.0, "one very long cue")
    assert chunk_segments([long], max_seconds=30) == [long]
    assert chunk_segments([], max_seconds=30) == []


def test_less_than_and_greater_than_in_plain_text_are_kept_but_real_tags_are_removed():
    text = "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nif a < b and c > d <i>then</i>\n"
    assert parse_vtt(text) == [SegmentIn(0.0, 2.0, "if a < b and c > d then")]


def test_cue_id_starting_with_note_or_region_is_not_a_comment_block():
    text = "WEBVTT\n\nREGIONAL-intro\n00:00:00.000 --> 00:00:01.000\nkept\n\nNOTE\ncomment\n"
    assert parse_vtt(text) == [SegmentIn(0.0, 1.0, "kept")]


def test_srt_with_bom_crlf_numbered_cues_and_tight_arrow():
    text = (
        "\ufeff1\r\n00:00:01,000-->00:00:02,500\r\nfirst\r\n\r\n"
        "2\r\n00:00:03,000 --> 00:00:04,000\r\nsecond\r\n"
    )
    assert parse_vtt(text) == [SegmentIn(1.0, 2.5, "first"), SegmentIn(3.0, 4.0, "second")]


def test_a_cue_that_ends_before_it_starts_is_dropped():
    assert parse_vtt("WEBVTT\n\n00:00:05.000 --> 00:00:01.000\nbackwards\n") == []


def test_overlapping_and_out_of_order_segments_keep_a_sane_time_range():
    nested = [SegmentIn(0.0, 20.0, "outer"), SegmentIn(5.0, 10.0, "inner")]
    assert chunk_segments(nested, max_seconds=30) == [SegmentIn(0.0, 20.0, "outer inner")]

    shuffled = [SegmentIn(50.0, 60.0, "late"), SegmentIn(0.0, 10.0, "early")]
    chunks = chunk_segments(shuffled, max_seconds=30)
    assert [c.text for c in chunks] == ["early", "late"]
    assert all(c.end_seconds >= c.start_seconds for c in chunks)
