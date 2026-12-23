import { expect, it } from "vitest";
import { levelTestError } from "./errorMessage";

const of = (action: "start" | "submit", status?: number) =>
  levelTestError(action, status ? new Response(null, { status }) : undefined);

it.each([undefined, 401, 429, 500, 502, 503])(
  "lets the same request be sent again after %s",
  (status) => {
    for (const action of ["start", "submit"] as const) {
      expect(of(action, status).message).toMatch(/try again/i);
      expect(of(action, status).restart).toBeUndefined();
    }
  },
);

it.each([
  [400, "Reload the test"],
  [422, "Reload the test"],
  [404, "Take a new test"],
  [409, "Take a new test"],
])("asks for another test when a submit fails with %i", (status, restart) => {
  expect(of("submit", status).restart).toBe(restart);
});
