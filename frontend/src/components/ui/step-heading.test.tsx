// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { StepHeading } from "./step-heading";

afterEach(cleanup);

it("takes the focus when a step opens, but not on the first screen", () => {
  const { rerender } = render(<StepHeading key="1">First</StepHeading>);
  expect(document.activeElement).toBe(document.body);
  rerender(
    <StepHeading key="2" focus>
      Second
    </StepHeading>,
  );
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1, name: "Second" }),
  );
});
