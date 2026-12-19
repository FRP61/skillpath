import re
from dataclasses import dataclass

import httpx

API = "https://www.googleapis.com/youtube/v3"
BATCH = 50  # videos.list takes at most 50 ids
# shortcut: at most 20 pages (1000 videos) per playlist, raise if a source needs more.
MAX_PAGES = 20
DURATION = re.compile(r"P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?")


class YouTubeError(Exception):
    pass


CONTROL_CHARS = re.compile(r"[\x00-\x1f\x7f]")


@dataclass
class VideoInfo:
    youtube_id: str
    title: str
    duration_seconds: int
    embeddable: bool


def parse_duration(iso: str) -> int:
    match = DURATION.fullmatch(iso)
    if not match or all(part is None for part in match.groups()):
        raise YouTubeError(f"unparsable duration: {iso!r}")
    days, hours, minutes, seconds = (int(part or 0) for part in match.groups())
    return days * 86400 + hours * 3600 + minutes * 60 + seconds


def _video_info(item: dict) -> VideoInfo:
    try:
        status, snippet = item["status"], item["snippet"]
        offered = (
            bool(status.get("embeddable"))
            and status.get("privacyStatus") != "private"
            and status.get("uploadStatus") not in ("rejected", "failed", "deleted")
            and snippet.get("liveBroadcastContent", "none") == "none"  # no live or upcoming streams
        )
        return VideoInfo(
            youtube_id=item["id"],
            # Untrusted text: no control characters (Postgres rejects NUL), bounded size.
            title=CONTROL_CHARS.sub(" ", snippet["title"])[:300],
            duration_seconds=parse_duration(item["contentDetails"]["duration"]),
            embeddable=offered,
        )
    except (KeyError, TypeError, AttributeError):
        raise YouTubeError("unexpected videos response") from None


class YouTubeClient:
    """Reads playlists through the YouTube Data API (playlists are cheap; search is not)."""

    def __init__(self, api_key: str | None, http: httpx.AsyncClient) -> None:
        self.api_key = api_key
        self.http = http

    async def _get(self, path: str, params: dict) -> dict:
        if not self.api_key:
            raise YouTubeError("YOUTUBE_API_KEY is not set")
        try:
            # The key goes in a header so it never appears in a URL or a log line.
            response = await self.http.get(
                f"{API}/{path}", params=params, headers={"x-goog-api-key": self.api_key}
            )
        except httpx.HTTPError as error:
            raise YouTubeError(f"network error: {type(error).__name__}") from None
        if response.status_code != 200:
            try:
                reason = response.json()["error"]["errors"][0]["reason"]
            except (ValueError, KeyError, IndexError, TypeError):
                reason = "unknown"
            raise YouTubeError(f"YouTube API error {response.status_code}: {reason}")
        try:
            return response.json()
        except ValueError:
            raise YouTubeError("YouTube returned a body that is not JSON") from None

    async def playlist_videos(self, playlist_id: str) -> list[VideoInfo]:
        """Videos of a playlist. Deleted ones are absent; private or non-embeddable ones have
        embeddable=False."""
        ids: list[str] = []
        token = None
        for _ in range(MAX_PAGES):
            params = {"part": "contentDetails", "playlistId": playlist_id, "maxResults": 50}
            if token:
                params["pageToken"] = token
            data = await self._get("playlistItems", params)
            try:
                ids += [item["contentDetails"]["videoId"] for item in data.get("items", [])]
            except (KeyError, TypeError):
                raise YouTubeError("unexpected playlistItems response") from None
            token = data.get("nextPageToken")
            if not token:
                break
        else:
            # Cutting the list silently would mark the rest of the playlist as unavailable.
            raise YouTubeError(f"playlist is too long (more than {MAX_PAGES} pages)")

        videos: list[VideoInfo] = []
        for start in range(0, len(ids), BATCH):
            params = {
                "part": "snippet,contentDetails,status",
                "id": ",".join(ids[start : start + BATCH]),
            }
            for item in (await self._get("videos", params)).get("items", []):
                videos.append(_video_info(item))
        return videos
