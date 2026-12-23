import { commonError } from "@/features/goal/errorMessage";

/** `restart` names the button when sending the same request again cannot help. */
export type LevelTestError = { message: string; restart?: string };

export function levelTestError(
  action: "start" | "submit",
  response?: Response,
): LevelTestError {
  const message = commonError(response);
  if (message) return { message };
  if (action === "start")
    return {
      message:
        response?.status === 422
          ? "Check your goal, then try again."
          : response?.status === 502
            ? "We couldn't write a good test for this goal. Please try again."
            : "We couldn't load the test. Please try again.",
    };
  switch (response?.status) {
    case 400:
    case 422:
      return {
        message:
          "Your answers don't fit this test. Reload it and check them again.",
        restart: "Reload the test",
      };
    case 404:
      return {
        message: "This test is no longer available.",
        restart: "Take a new test",
      };
    case 409:
      return {
        message: "This test was already checked, so it can't be sent again.",
        restart: "Take a new test",
      };
  }
  return { message: "We couldn't check your answers. Please try again." };
}
