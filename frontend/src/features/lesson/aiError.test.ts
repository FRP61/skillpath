import { expect, it } from "vitest";
import { aiError } from "./aiError";

const reply = (status: number, wait?: string) =>
  new Response(null, { status, headers: wait ? { "Retry-After": wait } : {} });

it.each(["task", "review", "explain", "cards"] as const)(
  "says when to come back with a %s and offers no instant retry on 429",
  (action) => {
    expect(aiError(action, reply(429, "1500"))).toEqual({
      message: "The service is busy. Please try again in 25 minutes.",
      retry: false,
    });
    expect(aiError(action, reply(503, "12"))).toEqual({
      message: "The service is busy. Please try again in 12 seconds.",
      retry: true,
    });
    expect(aiError(action, reply(502, "7")).message).toContain("in 7 seconds");
    expect(aiError(action, reply(502)).retry).toBe(true);
    expect(aiError(action).message).toMatch(/connection/);
  },
);
it.each([
  ["task", 409, "skill_locked", /locked/],
  ["explain", 409, "skill_locked", /locked/],
  ["cards", 409, "skill_locked", /locked/],
  ["cards", 404, "skill_not_found", /Skill not found/],
  ["explain", 409, "no_video_chosen", /Choose a video/],
  ["review", 404, "homework_not_found", /task is no longer available/],
  ["explain", 404, "skill_not_found", /Skill not found/],
  ["review", 422, undefined, /length/],
  ["task", 401, "session_required", /cookies/],
] as const)(
  "explains %s %i %s without a retry",
  (action, status, detail, message) => {
    const error = aiError(action, reply(status), detail);
    expect(error.message).toMatch(message);
    expect(error.retry).toBe(false);
  },
);
it("names the flashcards when the AI answer was not usable", () => {
  expect(aiError("cards", reply(502))).toEqual({
    message: "We couldn't make good flashcards. Please try again.",
    retry: true,
  });
});
