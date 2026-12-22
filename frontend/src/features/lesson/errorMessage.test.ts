import { expect, it } from "vitest";
import { errorMessage } from "./errorMessage";
it("keeps missing video errors neutral outside the tutor", () => {
  expect(
    errorMessage(new Response(null, { status: 409 }), "no_video_chosen"),
  ).toBe("Choose a video to continue.");
});
it.each([
  [401, /cookies/],
  [404, /not found/],
  [422, /not found/],
  [429, /Too many/],
  [502, /valid video/],
  [503, /temporarily/],
] as const)("explains HTTP %i", (status, message) => {
  expect(errorMessage(new Response(null, { status }), null)).toMatch(message);
});
it.each(["1.5", "3e2", "-3", "0", "9007199254740992"])(
  "ignores invalid wait %s",
  (value) => {
    expect(
      errorMessage(
        new Response(null, { status: 503, headers: { "Retry-After": value } }),
        null,
      ),
    ).toContain("in a moment");
  },
);
