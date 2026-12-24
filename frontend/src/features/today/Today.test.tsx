// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
} from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TodayPage } from "@/pages/TodayPage";

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock("@/api/client", () => ({ api }));

const progress = {
  xp: 40,
  level: 1,
  xp_into_level: 40,
  xp_for_next_level: 60,
  streak_days: 2,
};
const next_skill = {
  id: "s1",
  name: "Vectors",
  goal_id: "g1",
  goal: "Computer Vision Engineer",
};
const ok = (due_cards: number, next: unknown = next_skill) => ({
  response: new Response(),
  data: { progress, due_cards, next_skill: next },
});
const fail = (status: number, detail = "") => ({
  response: new Response(null, { status }),
  error: { detail },
});
function open(client = new QueryClient()) {
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <TodayPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}
const href = (name: string) =>
  screen.getByRole("link", { name }).getAttribute("href");
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => new Response()),
  );
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("leads to the review, the next lesson, its map and a new goal", async () => {
  api.GET.mockResolvedValue(ok(23));
  const { client } = open();
  await screen.findByRole("heading", { name: "23 cards to review" });
  expect(href("Review cards")).toBe("/review");
  screen.getByRole("heading", { name: "Vectors" });
  screen.getByText("Computer Vision Engineer");
  expect(href("Open lesson")).toBe("/skills/s1");
  expect(href("Skill map")).toBe("/goals/g1");
  expect(href("New goal")).toBe("/start");
  expect(api.GET).toHaveBeenCalledExactlyOnceWith(
    "/me/today",
    expect.objectContaining({
      params: {
        query: { tz: Intl.DateTimeFormat().resolvedOptions().timeZone },
      },
    }),
  );
  // The header may have failed while the server was asleep.
  expect(client.getQueryData(["progress"])).toEqual(progress);
});
it("offers the skill passport, but asks for the link only on a click", async () => {
  api.GET.mockResolvedValue(ok(0));
  open();
  await screen.findByRole("heading", { name: "Skill passport" });
  screen.getByRole("button", { name: "Get my link" });
  expect(api.POST).not.toHaveBeenCalled();
});
it("keeps the passport link when the student returns from its page", async () => {
  api.GET.mockResolvedValue(ok(5));
  api.POST.mockResolvedValue({
    response: new Response(),
    data: { token: "tok_1", name: null },
  });
  open();
  const get = await screen.findByRole("button", { name: "Get my link" });
  act(() => get.click());
  await screen.findByRole("link", { name: "Open page" });
  api.GET.mockResolvedValue(ok(4));
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await screen.findByRole("heading", { name: "4 cards to review" });
  screen.getByRole("link", { name: "Open page" });
});
it("counts one card", async () => {
  api.GET.mockResolvedValue(ok(1));
  open();
  await screen.findByRole("heading", { name: "1 card to review" });
});
it("has no review link without cards and stays neutral without a skill", async () => {
  api.GET.mockResolvedValue(ok(0, null));
  open();
  await screen.findByRole("heading", { name: "No cards to review right now" });
  screen.getByRole("heading", { name: "No open skill right now" });
  expect(screen.queryByRole("link", { name: "Review cards" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Open lesson" })).toBeNull();
  expect(href("New goal")).toBe("/start");
});
it("never starts a session for a new visitor", async () => {
  api.GET.mockResolvedValue(fail(401, "session_required"));
  open();
  await screen.findByRole("heading", { name: "Nothing here yet" });
  expect(screen.queryByRole("button", { name: "Get my link" })).toBeNull();
  expect(href("Set a goal")).toBe("/start");
  expect(api.POST).not.toHaveBeenCalled();
});
it("falls back to UTC when the server does not know the time zone", async () => {
  api.GET.mockResolvedValueOnce(
    fail(400, "invalid_time_zone"),
  ).mockResolvedValue(ok(2));
  open();
  await screen.findByRole("heading", { name: "2 cards to review" });
  expect(api.GET.mock.calls[1]![1].params.query.tz).toBe("UTC");
});
it("never shows the numbers of an earlier visit", async () => {
  api.GET.mockResolvedValue(ok(5));
  const first = open();
  await screen.findByRole("heading", { name: "5 cards to review" });
  first.unmount();
  api.GET.mockReturnValue(new Promise(() => {}));
  // The removal of an unused query is a timer, even with no time to live.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  open(first.client);
  screen.getByText("Loading your day…");
  expect(screen.queryByText("5 cards to review")).toBeNull();
});
it("reads again when the student returns to the tab", async () => {
  api.GET.mockResolvedValue(ok(5));
  open();
  await screen.findByRole("heading", { name: "5 cards to review" });
  api.GET.mockResolvedValue(ok(4));
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await screen.findByRole("heading", { name: "4 cards to review" });
});
it("waits for a sleeping server, then shows the day without a click", async () => {
  api.GET.mockResolvedValueOnce(fail(504)).mockResolvedValue(ok(3));
  let wake!: () => void;
  const asleep = new Promise<Response>((resolve) => {
    wake = () => resolve(new Response());
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => asleep),
  );
  open();
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  screen.getByText("Loading your day…");
  expect(screen.queryByRole("alert")).toBeNull();
  await act(async () => wake());
  await screen.findByRole("heading", { name: "3 cards to review" });
});
it("offers a retry after an error", async () => {
  api.GET.mockResolvedValue(fail(500));
  open();
  await screen.findByRole("alert");
  api.GET.mockResolvedValue(ok(3));
  act(() => screen.getByRole("button", { name: "Try again" }).click());
  await screen.findByRole("heading", { name: "3 cards to review" });
});

it("does not pause indefinitely offline", async () => {
  onlineManager.setOnline(false);
  try {
    api.GET.mockResolvedValue(fail(500));
    open();
    expect(api.GET).toHaveBeenCalledOnce();
    await screen.findByRole("alert");
  } finally {
    onlineManager.setOnline(true);
  }
});
