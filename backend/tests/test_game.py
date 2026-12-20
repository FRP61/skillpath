from datetime import date

import pytest

from app.game import level_for, streak_days, xp_into_level

TODAY = date(2026, 12, 20)


def days(*offsets: int) -> set[date]:
    return {date.fromordinal(TODAY.toordinal() - o) for o in offsets}


def test_level_steps_every_100_xp():
    assert [level_for(x) for x in (0, 99, 100, 199, 200, 1250)] == [1, 1, 2, 2, 3, 13]
    assert [xp_into_level(x) for x in (0, 99, 100, 250)] == [0, 99, 0, 50]


def test_negative_xp_is_treated_as_zero():
    assert (level_for(-5), xp_into_level(-5)) == (1, 0)


def test_streak_counts_consecutive_days_ending_today_or_yesterday():
    assert streak_days(days(0, 1, 2), TODAY) == 3
    assert streak_days(days(1, 2, 3, 4), TODAY) == 4  # nothing yet today: the streak is still alive


def test_streak_resets_after_a_missed_day():
    assert streak_days(days(2, 3, 4), TODAY) == 0  # yesterday was missed
    assert streak_days(days(0, 1, 3, 4), TODAY) == 2  # the gap at day 2 ends the run


def test_empty_days_give_zero():
    assert streak_days(set(), TODAY) == 0


@pytest.mark.parametrize(
    ("zone", "local_day"),
    [("Europe/Kyiv", date(2026, 12, 21)), ("America/Chicago", date(2026, 12, 20))],
)
def test_the_local_day_of_a_moment_depends_on_the_time_zone(zone, local_day):
    from datetime import UTC, datetime

    from app.game import local_date

    moment = datetime(2026, 12, 20, 23, 30, tzinfo=UTC)  # 01:30 next day in Kyiv, 17:30 in Chicago
    assert local_date(moment, zone) == local_day
