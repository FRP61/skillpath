import httpx
import pytest

from app.sources.youtube import VideoInfo, YouTubeClient, YouTubeError, parse_duration

KEY = "test-key-not-real"


def video(
    youtube_id,
    *,
    title="T",
    duration="PT10M",
    embeddable=True,
    privacy="public",
    live="none",
    upload="processed",
):
    return {
        "id": youtube_id,
        "snippet": {"title": title, "liveBroadcastContent": live},
        "contentDetails": {"duration": duration},
        "status": {"embeddable": embeddable, "privacyStatus": privacy, "uploadStatus": upload},
    }


def client(pages: dict[str, dict], videos: list[dict], calls: list | None = None):
    """playlistItems answers by pageToken ('' = first page); videos.list answers from `videos`."""

    def handler(request: httpx.Request) -> httpx.Response:
        if calls is not None:
            calls.append(request)
        assert request.headers["x-goog-api-key"] == KEY  # the key goes in a header, not the URL
        assert KEY not in str(request.url)
        params = request.url.params
        if request.url.path.endswith("/playlistItems"):
            return httpx.Response(200, json=pages[params.get("pageToken", "")])
        ids = params["id"].split(",")
        return httpx.Response(200, json={"items": [v for v in videos if v["id"] in ids]})

    return YouTubeClient(KEY, httpx.AsyncClient(transport=httpx.MockTransport(handler)))


def page(ids, next_token=None):
    body = {"items": [{"contentDetails": {"videoId": i}} for i in ids]}
    if next_token:
        body["nextPageToken"] = next_token
    return body


@pytest.mark.parametrize(
    ("iso", "seconds"),
    [("PT45S", 45), ("PT1M", 60), ("PT1H2M3S", 3723), ("P1DT1H", 90000), ("PT0S", 0), ("P0D", 0)],
)
def test_duration_iso8601_is_parsed(iso, seconds):
    assert parse_duration(iso) == seconds


@pytest.mark.parametrize("bad", ["", "10 minutes", "PT", "1:30"])
def test_unparsable_duration_raises_a_clear_error(bad):
    with pytest.raises(YouTubeError):
        parse_duration(bad)


async def test_playlist_videos_follows_pagination():
    api = client(
        {"": page(["aaaaaaaaaaa"], "p2"), "p2": page(["bbbbbbbbbbb"])},
        [video("aaaaaaaaaaa", title="One"), video("bbbbbbbbbbb", title="Two", duration="PT1M")],
    )

    assert await api.playlist_videos("PL1") == [
        VideoInfo("aaaaaaaaaaa", "One", 600, True),
        VideoInfo("bbbbbbbbbbb", "Two", 60, True),
    ]


async def test_private_deleted_and_non_embeddable_videos_are_marked_not_embeddable():
    api = client(
        {"": page(["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd"])},
        [
            video("aaaaaaaaaaa"),
            video("bbbbbbbbbbb", embeddable=False),
            video("ccccccccccc", privacy="private"),
            # ddddddddddd was deleted: videos.list simply does not return it
        ],
    )

    result = {v.youtube_id: v.embeddable for v in await api.playlist_videos("PL1")}

    assert result == {"aaaaaaaaaaa": True, "bbbbbbbbbbb": False, "ccccccccccc": False}


async def test_more_than_50_videos_are_looked_up_in_batches():
    ids = [f"{i:011d}" for i in range(120)]
    calls: list = []
    api = client({"": page(ids)}, [video(i) for i in ids], calls)

    result = await api.playlist_videos("PL1")

    assert len(result) == 120
    batches = [c for c in calls if c.url.path.endswith("/videos")]
    assert [len(c.url.params["id"].split(",")) for c in batches] == [50, 50, 20]


async def test_api_error_raises_a_clear_error_without_the_key():
    def handler(request):
        body = {"error": {"code": 403, "errors": [{"reason": "quotaExceeded"}], "message": "m"}}
        return httpx.Response(403, json=body)

    api = YouTubeClient(KEY, httpx.AsyncClient(transport=httpx.MockTransport(handler)))

    with pytest.raises(YouTubeError, match="quotaExceeded") as error:
        await api.playlist_videos("PL1")
    assert KEY not in str(error.value)


async def test_network_failure_raises_a_clear_error():
    def handler(request):
        raise httpx.ConnectError("boom")

    api = YouTubeClient(KEY, httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    with pytest.raises(YouTubeError):
        await api.playlist_videos("PL1")


async def test_empty_playlist_gives_no_videos():
    assert await client({"": page([])}, []).playlist_videos("PL1") == []


async def test_a_playlist_longer_than_the_page_limit_fails_instead_of_being_cut():
    pages = {"": page(["aaaaaaaaaaa"], "next")}
    pages["next"] = page(["bbbbbbbbbbb"], "next")  # always one more page
    api = client(pages, [video("aaaaaaaaaaa"), video("bbbbbbbbbbb")])
    with pytest.raises(YouTubeError, match="too long"):
        await api.playlist_videos("PL1")


async def test_playlist_not_found_raises_a_clear_error():
    def handler(request):
        body = {"error": {"code": 404, "errors": [{"reason": "playlistNotFound"}]}}
        return httpx.Response(404, json=body)

    api = YouTubeClient(KEY, httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    with pytest.raises(YouTubeError, match="playlistNotFound"):
        await api.playlist_videos("PL1")


async def test_malformed_items_and_bodies_raise_youtube_error_not_key_error():
    broken = {"id": "aaaaaaaaaaa", "snippet": {"title": "x"}}  # no contentDetails or status
    with pytest.raises(YouTubeError):
        await client({"": page(["aaaaaaaaaaa"])}, [broken]).playlist_videos("PL1")

    with pytest.raises(YouTubeError, match="duration"):
        await client({"": page(["a" * 11])}, [video("a" * 11, duration="P1W")]).playlist_videos("P")

    def html_body(request):
        return httpx.Response(200, text="<html>not json</html>")

    api = YouTubeClient(KEY, httpx.AsyncClient(transport=httpx.MockTransport(html_body)))
    with pytest.raises(YouTubeError):
        await api.playlist_videos("PL1")


async def test_live_upcoming_and_rejected_videos_are_not_offered():
    ids = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
    api = client(
        {"": page(ids)},
        [
            video(ids[0], live="live", duration="P0D"),
            video(ids[1], live="upcoming"),
            video(ids[2], upload="rejected"),
        ],
    )
    assert [v.embeddable for v in await api.playlist_videos("PL1")] == [False, False, False]


async def test_titles_are_cleaned_of_control_characters_and_cut_to_300():
    api = client(
        {"": page(["aaaaaaaaaaa"])}, [video("aaaaaaaaaaa", title="bad\x00title" + "x" * 400)]
    )
    [info] = await api.playlist_videos("PL1")
    assert "\x00" not in info.title and len(info.title) == 300


async def test_missing_api_key_gives_a_clear_error_before_any_request():
    api = YouTubeClient(None, httpx.AsyncClient(transport=httpx.MockTransport(lambda r: 1 / 0)))
    with pytest.raises(YouTubeError, match="YOUTUBE_API_KEY"):
        await api.playlist_videos("PL1")
