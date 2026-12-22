from datetime import datetime, timedelta

INTERVAL_DAYS = (1, 3, 7, 14, 30)  # days until the next review, by box 0..4


def next_review(box: int | None, known: bool, now: datetime) -> tuple[int, datetime]:
    """The new box and due time. A card never reviewed has no box (None)."""
    new_box = min((box or 0) + 1, len(INTERVAL_DAYS) - 1) if known else 0
    return new_box, now + timedelta(days=INTERVAL_DAYS[new_box])
