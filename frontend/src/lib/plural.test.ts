import { expect, it } from "vitest";
import { plural } from "./plural";

it.each([
  [0, "0 cards"],
  [1, "1 card"],
  [2, "2 cards"],
])("counts %i", (count, text) => {
  expect(plural(count, "card")).toBe(text);
});
