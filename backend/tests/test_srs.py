from datetime import UTC, datetime, timedelta

import pytest

from app.srs import INTERVAL_DAYS, next_review

NOW = datetime(2026, 12, 22, 12, 0, tzinfo=UTC)


def test_intervals_are_1_3_7_14_30_days():
    assert INTERVAL_DAYS == (1, 3, 7, 14, 30)


def test_dont_know_puts_any_card_in_box_0_due_in_one_day():
    for box in (None, 0, 2, 4):
        assert next_review(box, False, NOW) == (0, NOW + timedelta(days=1))


def test_know_moves_a_new_card_to_box_1():
    assert next_review(None, True, NOW) == (1, NOW + timedelta(days=3))


@pytest.mark.parametrize("box, expected_box, days", [(0, 1, 3), (1, 2, 7), (2, 3, 14), (3, 4, 30)])
def test_know_moves_a_card_up_one_box(box, expected_box, days):
    assert next_review(box, True, NOW) == (expected_box, NOW + timedelta(days=days))


def test_the_top_box_stays_the_top_box():
    assert next_review(4, True, NOW) == (4, NOW + timedelta(days=30))
