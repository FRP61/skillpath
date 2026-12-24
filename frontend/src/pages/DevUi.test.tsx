// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import { AppRoutes } from "@/app/router";
import { DevUi } from "./DevUi";

afterEach(cleanup);

it("labels each component group", () => {
  render(<DevUi />);
  for (const name of [
    "Buttons",
    "Fields",
    "Cards",
    "Progress",
    "Badges",
    "Timecode chip",
    "Map nodes",
    "Brackets",
    "States",
    "Level test question",
    "Flashcard",
    "Answer and review",
  ]) {
    expect(screen.getByRole("heading", { name, level: 2 })).toBeDefined();
  }
});

it("updates and resets the lesson preview at /dev/ui", async () => {
  render(
    <MemoryRouter initialEntries={["/dev/ui"]}>
      <AppRoutes />
    </MemoryRouter>,
  );
  const bar = await screen.findByRole("progressbar", { name: "Daily goal" });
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

it("shows every map node state and lets one be selected", () => {
  render(<DevUi />);
  screen.getByRole("button", {
    name: "Vectors, completed, practice passed",
    pressed: false,
  });
  screen.getByRole("button", { name: "Image filters, open", pressed: true });
  fireEvent.click(
    screen.getByRole("button", { name: "Edge detection, locked" }),
  );
  screen.getByRole("button", { name: "Edge detection, locked", pressed: true });
  screen.getByRole("button", { name: "Image filters, open", pressed: false });
});

it("reports the moment of a clicked timecode chip", () => {
  render(<DevUi />);
  fireEvent.click(screen.getByRole("button", { name: "Jump to 1:28:33" }));
  screen.getByText("The video plays from 1:28:33");
});

it("lets the sample question be answered", () => {
  render(<DevUi />);
  const option = screen.getByRole<HTMLInputElement>("radio", {
    name: "The angle between them",
  });
  const next = screen.getByRole("button", { name: "Next" });
  expect(next.hasAttribute("disabled")).toBe(true);
  fireEvent.click(option);
  expect(option.checked).toBe(true);
  expect(next.hasAttribute("disabled")).toBe(false);
});

it("checks the length of the sample answer and shows a review", () => {
  render(<DevUi />);
  fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
  screen.getByText("Write between 20 and 4,000 characters.");
  fireEvent.change(screen.getByLabelText("Your answer"), {
    target: { value: "The angle shows how close they are." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
  screen.getByRole("heading", { name: "Not passed yet · 1 of 2 criteria met" });
});

it("turns the sample flashcard", () => {
  render(<DevUi />);
  fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
  screen.getByText("The two vectors are perpendicular.");
  fireEvent.click(screen.getByRole("button", { name: "I knew it" }));
  screen.getByRole("button", { name: "Show answer" });
});
