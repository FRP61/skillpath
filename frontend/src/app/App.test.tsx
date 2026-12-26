// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";
vi.mock("@/features/progress/ProgressHeader", () => ({
  ProgressHeader: () => null,
}));
function start(path = "/start") {
  vi.useFakeTimers();
  const probe = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new TypeError("Connection refused"));
  vi.stubGlobal("fetch", probe);
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return probe;
}
async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("renders the goal form immediately without flashing on fast recovery", async () => {
  const probe = start();
  expect(screen.getByRole("radiogroup")).toBeTruthy();
  probe.mockResolvedValue(new Response());
  await advance(4000);
  expect(screen.queryByRole("status")).toBeNull();
  expect(probe).toHaveBeenCalledTimes(2);
});
it("shows a polite status after three seconds until ready", async () => {
  const probe = start();
  await advance(2999);
  expect(screen.queryByRole("status")).toBeNull();
  await advance(1);
  const status = screen.getByRole("status");
  expect(status.getAttribute("aria-live")).toBe("polite");
  // In the page flow above the content, so it cannot cover the buttons.
  expect(status.closest("aside")!.className).not.toMatch(/fixed|absolute/);
  expect(
    status.compareDocumentPosition(screen.getByRole("main")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  probe.mockResolvedValue(new Response());
  await advance(1000);
  expect(screen.queryByRole("status")).toBeNull();
});
it("restarts polling after two minutes of refused connections", async () => {
  const probe = start();
  await advance(120000);
  const count = probe.mock.calls.length;
  probe.mockResolvedValue(new Response());
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await advance(0);
  expect(probe).toHaveBeenCalledTimes(count + 1);
  expect(screen.queryByText("Try again")).toBeNull();
});
it("leaves the UI gallery unobstructed", async () => {
  start("/dev/ui");
  await advance(120000);
  expect(screen.queryByText("Try again")).toBeNull();
});
it("cancels the next poll on unmount", async () => {
  const probe = start();
  await advance(100);
  cleanup();
  await advance(5000);
  expect(probe).toHaveBeenCalledTimes(1);
});
