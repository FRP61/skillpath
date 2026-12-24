// @vitest-environment jsdom
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ReviewPage } from "@/pages/ReviewPage";

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn() }));
vi.mock("@/api/client", () => ({ api }));

const card = (n: number) => ({
  id: "card-" + n,
  front: "Question " + n,
  back: "Answer " + n,
  skill_name: "Skill " + n,
});
const ok = (data: unknown) => ({ response: new Response(), data });
const fail = (status: number, detail = "", wait = "") => ({
  response: new Response(null, { status, headers: { "Retry-After": wait } }),
  error: { detail },
});
const queue = (numbers: number[], due_count = numbers.length) =>
  ok({ cards: numbers.map(card), due_count });
const saved = ok({ box: 1, due_at: "2026-12-27T10:00:00Z" });

function open() {
  return render(
    <StrictMode>
      <MemoryRouter>
        <ReviewPage />
      </MemoryRouter>
    </StrictMode>,
  );
}
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const question = (n: number) =>
  screen.findByRole("heading", { level: 1, name: "Question " + n });
async function expectFocus(n: number) {
  const heading = await question(n);
  expect(document.activeElement).toBe(heading);
}
async function answer(n: number, name = "I knew it") {
  await question(n);
  click("Show answer");
  click(name);
}
beforeEach(() => {
  // The server is ready whenever it is asked.
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => new Response()),
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("goes through the cards one by one and sums up the round", async () => {
  api.GET.mockResolvedValue(queue([1, 2]));
  api.POST.mockResolvedValue(saved);
  open();
  const first = await question(1);
  // A freshly opened page does not take the focus.
  expect(document.activeElement).not.toBe(first);
  screen.getByText("Card 1 of 2");
  screen.getByText("Skill 1");
  screen.getByText("AI-generated card. It can contain mistakes.");
  expect(screen.queryByText("Answer 1")).toBeNull();
  expect(screen.queryByRole("button", { name: "I knew it" })).toBeNull();

  click("Show answer");
  // On the text, not on a button: a held Enter key must not grade the card.
  expect(document.activeElement).toBe(screen.getByText("Answer 1"));
  expect(screen.queryByRole("button", { name: "Show answer" })).toBeNull();
  click("I knew it");

  await expectFocus(2);
  expect(screen.queryByText("Answer 2")).toBeNull();
  await answer(2, "I didn't know");
  const end = await screen.findByRole("heading", { name: "Round finished" });
  expect(document.activeElement).toBe(end);
  screen.getByText("You knew 1 of 2 cards.");
  screen.getByText("The ones you didn't know come back in 12 hours.");
  expect(screen.queryByRole("button", { name: "Next round" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Back to today" }).getAttribute("href"),
  ).toBe("/today");
  expect(document.body.textContent).not.toMatch(/XP|streak/i);
  expect(
    api.POST.mock.calls.map(([path, init]) => [path, init.params, init.body]),
  ).toEqual([
    ["/review/{card_id}", { path: { card_id: "card-1" } }, { known: true }],
    ["/review/{card_id}", { path: { card_id: "card-2" } }, { known: false }],
  ]);
});

it("saves a double click once", async () => {
  api.GET.mockResolvedValue(queue([1, 2]));
  let finish!: (value: unknown) => void;
  api.POST.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  open();
  await question(1);
  click("Show answer");
  const known = screen.getByRole("button", { name: "I knew it" });
  act(() => {
    known.click();
    known.click();
  });
  click("I didn't know");
  expect(known.getAttribute("aria-disabled")).toBe("true");
  await act(async () => finish(saved));
  await question(2);
  expect(api.POST).toHaveBeenCalledOnce();
});

it("keeps the round when the window gets the focus again", async () => {
  api.GET.mockResolvedValue(queue([1, 2]));
  open();
  await question(1);
  click("Show answer");
  const reads = api.GET.mock.calls.length;
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(api.GET).toHaveBeenCalledTimes(reads);
  screen.getByText("Answer 1");
});

it("offers the next round when more cards wait than one round holds", async () => {
  api.GET.mockResolvedValue(queue([1], 3));
  api.POST.mockResolvedValue(saved);
  open();
  await answer(1);
  await screen.findByText("2 more cards are waiting.");
  // A stale queue must not let the student grade card 1 twice.
  api.GET.mockResolvedValue(queue([1, 2, 3]));
  click("Next round");
  await expectFocus(2);
  await answer(2, "I didn't know");
  await answer(3);
  // The count starts again with each round.
  await screen.findByText("You knew 1 of 2 cards.");
});

it.each([
  ["no connection", () => Promise.reject(new TypeError("offline"))],
  ["500", () => Promise.resolve(fail(500))],
])(
  "after a lost reply (%s) reads the queue again and does not repeat the answer",
  async (_, lost) => {
    api.GET.mockResolvedValue(queue([1, 2]));
    api.POST.mockImplementationOnce(lost).mockResolvedValue(saved);
    open();
    await question(1);
    // The server saved the first answer, only the reply was lost.
    api.GET.mockResolvedValue(queue([2]));
    click("Show answer");
    click("I knew it");
    await expectFocus(2);
    screen.getByText(/We loaded your cards again/);
    expect(api.POST).toHaveBeenCalledOnce();
    await answer(2);
    await screen.findByText("You knew 2 of 2 cards.");
    expect(api.POST).toHaveBeenCalledTimes(2);
  },
);

it("shows the same card again when the lost answer was not saved", async () => {
  api.GET.mockResolvedValue(queue([1]));
  api.POST.mockRejectedValueOnce(new TypeError("offline")).mockResolvedValue(
    saved,
  );
  open();
  await answer(1);
  await screen.findByText(/We loaded your cards again/);
  await question(1);
  expect(screen.queryByText("Answer 1")).toBeNull();
  await answer(1);
  await screen.findByText("You knew 1 of 1 card.");
});

it("keeps a rejected answer on the card", async () => {
  api.GET.mockResolvedValue(queue([1]));
  api.POST.mockResolvedValueOnce(fail(429, "rate_limited", "30"));
  open();
  await answer(1);
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /in 30 seconds/,
  );
  screen.getByText("Answer 1");
  api.POST.mockResolvedValue(saved);
  click("I knew it");
  await screen.findByRole("heading", { name: "Round finished" });
});

it("moves on when the card no longer exists", async () => {
  api.GET.mockResolvedValue(queue([1, 2]));
  api.POST.mockResolvedValueOnce(fail(404, "card_not_found"));
  open();
  await question(1);
  api.GET.mockResolvedValue(queue([]));
  click("Show answer");
  click("I knew it");
  await screen.findByRole("heading", { name: "No cards to review right now" });
});

it("explains an empty queue", async () => {
  api.GET.mockResolvedValue(queue([]));
  open();
  await screen.findByRole("heading", { name: "No cards to review right now" });
  screen.getByText(/“Make flashcards” in a lesson/);
  screen.getByText(/come back after 12 hours/);
  screen.getByRole("link", { name: "Back to today" });
});

it("never starts a session for a new visitor", async () => {
  api.GET.mockResolvedValue(fail(401, "session_required"));
  open();
  await screen.findByRole("heading", { name: "Nothing here yet" });
  expect(
    screen.getByRole("link", { name: "Set a goal" }).getAttribute("href"),
  ).toBe("/start");
  expect(api.POST).not.toHaveBeenCalled();
});

it("does not start a session when it ends during the review", async () => {
  api.GET.mockResolvedValue(queue([1]));
  api.POST.mockResolvedValue(fail(401, "session_required"));
  open();
  await answer(1);
  await screen.findByRole("heading", { name: "Nothing here yet" });
  expect(api.POST.mock.calls.map(([path]) => path)).toEqual([
    "/review/{card_id}",
  ]);
});

it("offers to read the queue again after an error", async () => {
  api.GET.mockResolvedValue(fail(500));
  open();
  await screen.findByRole("alert");
  api.GET.mockResolvedValue(queue([1]));
  click("Try again");
  await question(1);
});

it("waits for a sleeping server instead of showing an error", async () => {
  api.GET.mockResolvedValue(fail(503));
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
  screen.getByText("Loading your cards…");
  expect(screen.queryByRole("alert")).toBeNull();
  api.GET.mockResolvedValue(queue([1]));
  await act(async () => wake());
  await question(1);
});
