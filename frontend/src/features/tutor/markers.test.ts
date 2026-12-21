import { it, expect } from "vitest";
import { parseMarkers } from "./markers";
it("matches by number and keeps unknown markers and array indexing intact", () => {
  const a = { number: 1, start_seconds: 42, end_seconds: 45, quote: "one" };
  const b = { ...a, number: 2 };
  expect(
    parseMarkers("arr[0] arr[1] x][1] [9] [1] [1, 2] [1, 9]", [b, a]),
  ).toEqual([
    "arr[0] arr[1] x][1] [9] ",
    a,
    " ",
    a,
    ", ",
    b,
    " ",
    a,
    ", ",
    "[9]",
  ]);
});
it("allows consecutive markers only after a recognized citation", () => {
  const a = { number: 1, start_seconds: 1, end_seconds: 2, quote: "one" };
  const b = { ...a, number: 2 };
  expect(parseMarkers("文[1][2]字 [1,2] word[1][2] [9][1]", [a, b])).toEqual([
    "文",
    a,
    b,
    "字 ",
    a,
    ",",
    b,
    " word[1][2] [9][1]",
  ]);
});
