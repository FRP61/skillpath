export function errorMessage(response: Response, detail: unknown) {
  switch (response.status) {
    case 401:
      return "We couldn't start a session. Allow cookies and try again.";
    case 404:
    case 422:
      return "Skill not found.";
    case 409:
      switch (detail) {
        case "skill_locked":
          return "This skill is locked. Complete its prerequisites first.";
        case "video_not_available":
          return "This video is unavailable. Choose another video.";
        case "no_videos_available":
          return "No videos for this skill yet";
        case "retry_not_allowed":
          return "You can't retry this activity yet.";
      }
      break;
    case 502:
      return "We couldn't get valid video suggestions. Please try again.";
    case 429:
    case 503: {
      const value = response.headers.get("Retry-After") ?? "";
      const seconds = Number(value);
      const reason =
        response.status === 429
          ? "Too many requests."
          : "Suggestions are temporarily unavailable.";
      return (
        reason +
        (/^\d+$/.test(value) && Number.isSafeInteger(seconds) && seconds > 0
          ? " Try again in " +
            seconds +
            (seconds === 1 ? " second." : " seconds.")
          : " Try again in a moment.")
      );
    }
  }
  return "Couldn't load the lesson. Please try again.";
}
