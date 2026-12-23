import { retryAfter } from "@/lib/retryAfter";

/** Errors that mean the same for a level test and for a new map. */
export function commonError(response?: Response) {
  // Without a response the server could not be reached.
  if (!response) return "Check your internet connection and try again.";
  switch (response.status) {
    case 401:
      return "We couldn't start a session. Allow cookies and try again.";
    case 502:
      if (!response.headers.has("Retry-After")) return;
      return `The service couldn't complete your request. Please try again ${retryAfter(response)}.`;
    case 429:
    case 503:
      return `The service is busy. Please try again ${retryAfter(response)}.`;
  }
}

export function goalError(response?: Response) {
  const message = commonError(response);
  if (message) return message;
  switch (response?.status) {
    case 422:
      return "Check your goal and experience level, then try again.";
    case 502:
      return "We couldn't build your skill map. Please try again.";
  }
  return "We couldn't save your goal. Please try again.";
}
