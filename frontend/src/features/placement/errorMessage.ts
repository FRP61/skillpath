import { commonError } from "@/features/goal/errorMessage";

/**
 * `restart` names the button when sending the same answers again cannot help.
 * `final` means that no request can help, so there is only the way back.
 */
export type PlacementError = {
  message: string;
  restart?: string;
  final?: boolean;
};

export function placementError(
  action: "start" | "submit",
  response?: Response,
): PlacementError {
  const message = commonError(response);
  if (message) return { message };
  const status = response?.status;
  if (action === "start") {
    if (status === 404)
      return {
        message: "This skill map is not available in this browser.",
        final: true,
      };
    if (status === 409)
      return {
        message: "You already completed every skill on this map.",
        final: true,
      };
    return {
      message:
        status === 502
          ? "We couldn't write good questions for this map. Please try again."
          : "We couldn't load the questions. Please try again.",
    };
  }
  switch (status) {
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
        restart: "Reload the test",
      };
    case 409:
      return {
        message: "These answers were already checked.",
        restart: "See the result",
      };
  }
  return { message: "We couldn't check your answers. Please try again." };
}
