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
import { Flashcards } from "./Flashcards";
import { useDeck } from "./useDeck";

const api = vi.hoisted(() => ({ POST: vi.fn() }));
vi.mock("@/api/client", () => ({ api }));

const deck = (count: number) => ({
  response: new Response(),
  data: {
    skill_id: "s",
    cards: Array.from({ length: count }, (_, i) => ({
      id: "c" + i,
      front: "F",
      back: "B",
    })),
  },
});
const fail = (status: number, detail: string, wait = "") => ({
  response: new Response(null, {
    status,
    headers: wait ? { "Retry-After": wait } : {},
  }),
  error: { detail },
});
function Lesson({ id = "s" }) {
  return <Flashcards deck={useDeck(id)} />;
}
function open() {
  return render(<Lesson />, { wrapper: MemoryRouter });
}
const make = () =>
  fireEvent.click(screen.getByRole("button", { name: "Make flashcards" }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("makes a deck only on a click, once for a double click", async () => {
  api.POST.mockResolvedValue(deck(8));
  open();
  expect(api.POST).not.toHaveBeenCalled();
  const button = screen.getByRole("button", { name: "Make flashcards" });
  act(() => {
    button.click();
    button.click();
  });
  const title = await screen.findByRole("heading", { name: "8 cards ready" });
  expect(document.activeElement).toBe(title);
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(
    "/skills/{skill_id}/cards",
    expect.objectContaining({ params: { path: { skill_id: "s" } } }),
  );
  screen.getByText("AI-generated cards. They can contain mistakes.");
  expect(
    screen.getByRole("link", { name: "Review cards" }).getAttribute("href"),
  ).toBe("/review");
  expect(screen.queryByRole("button")).toBeNull();
});
it("starts a session once when the server asks for one", async () => {
  api.POST.mockResolvedValueOnce(fail(401, "session_required"))
    .mockResolvedValueOnce({ response: new Response() })
    .mockResolvedValueOnce(deck(1));
  open();
  make();
  await screen.findByRole("heading", { name: "1 card ready" });
  expect(api.POST.mock.calls.map(([path]) => path)).toEqual([
    "/skills/{skill_id}/cards",
    "/session",
    "/skills/{skill_id}/cards",
  ]);
});
it.each([
  [429, "rate_limited", "90", /in 2 minutes/, false],
  [502, "ai_invalid_output", "", /good flashcards/, true],
  [503, "ai_unavailable", "12", /in 12 seconds/, true],
  [409, "skill_locked", "", /locked/, false],
])("explains %i %s", async (status, detail, wait, message, retry) => {
  api.POST.mockResolvedValue(fail(status, detail, wait));
  open();
  make();
  expect((await screen.findByRole("alert")).textContent).toMatch(message);
  expect(!!screen.queryByRole("button", { name: "Try again" })).toBe(retry);
});
it.each([fail(409, "skill_locked"), fail(404, "skill_not_found")])(
  "does not resubmit for an unavailable skill",
  async (failure) => {
    api.POST.mockResolvedValue(failure);
    open();
    make();
    await screen.findByRole("alert");
    make();
    expect(api.POST).toHaveBeenCalledOnce();
  },
);
