// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ErrorMessage, Loading, NotFound } from "./message";

afterEach(cleanup);

it("announces waiting and stops the ring with reduced motion", () => {
  render(<Loading>Loading lesson…</Loading>);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe("Loading lesson…");
  const ring = status.querySelector("[aria-hidden]")!;
  expect(ring.classList).toContain("motion-safe:animate-spin");
  expect(ring.classList).not.toContain("animate-spin");
});

it("announces an error as its text only", () => {
  render(<ErrorMessage>Check your connection</ErrorMessage>);
  expect(screen.getByRole("alert").textContent).toBe("Check your connection");
});

it("keeps the not-found title a heading inside the alert", () => {
  render(<NotFound title="Goal not found">Check the link.</NotFound>);
  expect(screen.getByRole("alert").textContent).toContain("Check the link.");
  screen.getByRole("heading", { level: 1, name: "Goal not found" });
});
