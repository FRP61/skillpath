from datetime import datetime, timedelta

# Time until the next review, by box 0..4. The first one is half a day, so that a student who
# studies in the evening finds the card waiting the next morning.
INTERVALS = (timedelta(hours=12), *(timedelta(days=d) for d in (3, 7, 14, 30)))


def next_review(box: int | None, known: bool, now: datetime) -> tuple[int, datetime]:
    """The new box and due time. A card never reviewed has no box (None)."""
    new_box = min((box or 0) + 1, len(INTERVALS) - 1) if known else 0
    return new_box, now + INTERVALS[new_box]
