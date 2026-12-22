// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "@/app/router";
import { DevUi } from "./DevUi";

afterEach(cleanup);

it("labels each component group", () => {
  render(<DevUi />);
  for (const name of ["Buttons", "Fields", "Cards", "Progress", "Badges"]) {
    expect(screen.getByRole("heading", { name, level: 2 })).toBeDefined();
  }
});

it("updates and resets the lesson preview at /dev/ui", () => {
  render(
    <MemoryRouter initialEntries={["/dev/ui"]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  const bar = screen.getByRole("progressbar", { name: "Daily goal" });
  const advance = screen.getByRole("button", { name: "Complete lesson" });
  expect(bar.getAttribute("aria-valuenow")).toBe("60");
  fireEvent.click(advance);
  expect(screen.getByText("80 XP")).toBeDefined();
  fireEvent.click(advance);
  expect(bar.getAttribute("aria-valuenow")).toBe("100");
  expect(advance.hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(bar.getAttribute("aria-valuenow")).toBe("60");
});
