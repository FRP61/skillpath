import { commonError } from "@/features/goal/errorMessage";

/** `retry` is false when sending the same request again cannot help right now. */
export type AiError = { message: string; retry: boolean };

const invalid = {
  task: "We couldn't write a good task for this skill. Please try again.",
  review: "We couldn't review your text. Please try again.",
  explain: "We couldn't review your text. Please try again.",
  cards: "We couldn't make good flashcards. Please try again.",
};

/** Errors of the practice task, its review, the check of an explanation and the flashcards. */
export function aiError(
  action: keyof typeof invalid,
  response?: Response,
  detail?: unknown,
): AiError {
  const status = response?.status;
  const message = commonError(response);
  if (message)
    return { message, retry: !status || status === 502 || status === 503 };
  if (detail === "skill_locked")
    return {
      message: "This skill is locked. Complete its prerequisites first.",
      retry: false,
    };
  if (detail === "no_video_chosen")
    return {
      message:
        "Choose a video for this skill first. Your explanation is compared with it.",
      retry: false,
    };
  if (status === 404)
    return {
      message:
        action === "review"
          ? "This task is no longer available."
          : "Skill not found.",
      retry: false,
    };
  if (status === 422 && (action === "review" || action === "explain"))
    return {
      message: "Check the length of your text and send it again.",
      retry: false,
    };
  return { message: invalid[action], retry: true };
}
