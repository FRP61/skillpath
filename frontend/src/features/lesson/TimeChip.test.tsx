// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TimeChip } from "./TimeChip";
afterEach(cleanup);

it("shows the time and jumps to its second", () => {
  const onJump = vi.fn();
  render(<TimeChip seconds={3754} onJump={onJump} />);
  const chip = screen.getByRole("button", { name: "Jump to 1:02:34" });
  screen.getByText("1:02:34");
  fireEvent.click(chip);
  expect(onJump).toHaveBeenCalledExactlyOnceWith(3754);
});
it("accepts a longer accessible name", () => {
  render(<TimeChip seconds={5} label="[1] Jump to 00:05" onJump={vi.fn()} />);
  screen.getByRole("button", { name: "[1] Jump to 00:05" });
});
