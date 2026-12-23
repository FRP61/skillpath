// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ResultHeading } from "./result-heading";

afterEach(cleanup);

const page = (result: boolean) => (
  <>
    <input aria-label="Tutor" />
    <section>
      <button>Send</button>
      {result && <ResultHeading>Passed</ResultHeading>}
    </section>
  </>
);

it.each([
  ["moves the focus from its own section", "Send", "Passed"],
  ["leaves the focus in another part of the page", "Tutor", "Tutor"],
])("%s", (_, before, after) => {
  const find = (name: string) =>
    screen.queryByRole("heading", { name }) ??
    screen.queryByRole("button", { name }) ??
    screen.getByLabelText(name);
  const { rerender } = render(page(false));
  find(before).focus();
  rerender(page(true));
  expect(document.activeElement).toBe(find(after));
});
