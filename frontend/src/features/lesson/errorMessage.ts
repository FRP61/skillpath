/** An empty result, not a failure, so the page shows it as plain text. */
export const NO_VIDEOS = "No videos for this skill yet";

export function errorMessage(
  response: Response,
  detail: unknown,
  context: "lesson" | "tutor" | "quiz" = "lesson",
) {
  const tutor = context === "tutor";
  const quiz = context === "quiz";
  if (quiz) {
    if (response.status === 404)
      return detail === "skill_not_found"
        ? "Skill not found."
        : "Quiz not found. Start the quiz again.";
    if (response.status === 400 || response.status === 422)
      return "Invalid quiz answer. Reload the lesson.";
    if (response.status === 502)
      return "We couldn't create a valid quiz. Please try again.";
    if (response.status === 409 && detail === "no_video_chosen")
      return "Choose a video before starting the quiz.";
  }
  switch (response.status) {
    case 401:
      return "We couldn't start a session. Allow cookies and try again.";
    case 404:
      return "Skill not found.";
    case 422:
      return tutor ? "Check your question and try again." : "Skill not found.";
    case 409:
      switch (detail) {
        case "no_video_chosen":
          return tutor
            ? "Choose a video before asking a question."
            : "Choose a video to continue.";
        case "skill_locked":
          return "This skill is locked. Complete its prerequisites first.";
        case "video_not_available":
          return "This video is unavailable. Choose another video.";
        case "no_videos_available":
          return NO_VIDEOS;
        case "retry_not_allowed":
          return "You can't retry this activity yet.";
      }
      break;
    case 502:
      if (tutor)
        return "The tutor couldn't provide a valid answer. Please try again.";
      return "We couldn't get valid video suggestions. Please try again.";
    case 429:
    case 503: {
      const value = response.headers.get("Retry-After") ?? "";
      const seconds = Number(value);
      const reason =
        response.status === 429
          ? "Too many requests."
          : tutor
            ? "The tutor is temporarily unavailable."
            : quiz
              ? "The quiz is temporarily unavailable."
              : "Suggestions are temporarily unavailable.";
      const minutes = Math.floor(seconds / 60);
      const remaining = seconds % 60;
      const wait = [
        minutes ? minutes + (minutes === 1 ? " minute" : " minutes") : "",
        remaining ? remaining + (remaining === 1 ? " second" : " seconds") : "",
      ]
        .filter(Boolean)
        .join(" ");
      return (
        reason +
        (/^\d+$/.test(value) && Number.isSafeInteger(seconds) && seconds > 0
          ? " Try again in " + wait + "."
          : " Try again in a moment.")
      );
    }
  }
  if (quiz) return "Could not load the quiz. Please try again.";
  return tutor
    ? "Couldn't get an answer. Please try again."
    : "Couldn't load the lesson. Please try again.";
}
