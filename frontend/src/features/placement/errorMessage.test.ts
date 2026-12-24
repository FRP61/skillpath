import { expect, it } from "vitest";
import { placementError } from "./errorMessage";

const of = (action: "start" | "submit", status?: number) =>
  placementError(action, status ? new Response(null, { status }) : undefined);

it.each([undefined, 401, 429, 500, 502, 503])(
  "lets the same request be sent again after %s",
  (status) => {
    for (const action of ["start", "submit"] as const) {
      const error = of(action, status);
      expect(error.message).toMatch(/try again/i);
      expect(error.restart).toBeUndefined();
      expect(error.final).toBeUndefined();
    }
  },
);

it.each([404, 409])("offers no retry when a start fails with %i", (status) => {
  expect(of("start", status).final).toBe(true);
});

it.each([
  [400, "Reload the test"],
  [422, "Reload the test"],
  [404, "Reload the test"],
  [409, "See the result"],
])("loads the test again when a submit fails with %i", (status, restart) => {
  expect(of("submit", status).restart).toBe(restart);
});
