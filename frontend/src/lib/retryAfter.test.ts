import { expect, it } from "vitest";
import { retryAfter } from "./retryAfter";

it.each([
  ["1", "in 1 second"],
  ["37", "in 37 seconds"],
  ["60", "in 1 minute"],
  ["61", "in 2 minutes"],
  ["0", "later"],
  ["soon", "later"],
  [undefined, "later"],
] as const)("turns Retry-After %s into words", (value, words) => {
  const headers = value ? { "Retry-After": value } : undefined;
  expect(retryAfter(new Response(null, { headers }))).toBe(words);
});
