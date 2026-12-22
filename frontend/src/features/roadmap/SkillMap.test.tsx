// @vitest-environment jsdom
import {
  act,
  waitFor,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRoutes } from "@/app/router";
import SkillMap from "./SkillMap";
const get = vi.hoisted(() => vi.fn());
vi.mock("@/features/progress/ProgressHeader", () => ({
  ProgressHeader: () => null,
}));
vi.mock("@/api/client", () => ({
  api: { GET: get, POST: async () => ({ response: new Response() }) },
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
afterEach(() => {
  cleanup();
  get.mockReset();
});
const skill = {
  id: "a",
  name: "Vectors",
  description: "<b>Learn</b>",
  requires: [],
};
it("locked skill click does not call onSelect", () => {
  const select = vi.fn();
  render(
    <SkillMap skills={[{ ...skill, status: "locked" }]} onSelect={select} />,
  );
  const button = screen.getByText("Vectors").closest("button")!;
  expect(button.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(button);
  expect(select).not.toHaveBeenCalled();
});
it("skill nodes accept mouse clicks", () => {
  // jsdom ignores pointer-events on fireEvent, so assert the style React Flow puts on the node wrapper.
  render(
    <SkillMap skills={[{ ...skill, status: "open" }]} onSelect={vi.fn()} />,
  );
  const node = screen
    .getByText("Vectors")
    .closest<HTMLElement>(".react-flow__node")!;
  expect(node.style.pointerEvents).toBe("all");
});
const goalId = "e3481d32-ef94-48de-9339-91303a84dd7d";
function page(id = goalId) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/goals/" + id]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}
it("GoalPage shows the retry message with the wait time when the API returns 503 with Retry-After", async () => {
  get.mockResolvedValue({
    response: new Response(null, {
      status: 503,
      headers: { "Retry-After": "37" },
    }),
  });
  page();
  expect((await screen.findByRole("alert")).textContent).toMatch(/37 seconds/);
});
it.each([404, 422])("links to the goal question for %i", async (status) => {
  get.mockResolvedValue({ response: new Response(null, { status }) });
  page();
  await screen.findByText(/goal not found/i);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/start");
});
it("retries network errors and shows empty maps", async () => {
  get.mockRejectedValueOnce(new Error()).mockResolvedValue({
    response: new Response(),
    data: { goal: "Math", skills: [] },
  });
  page();
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText(/no skills/i);
});
it.each(["open", "done"])("opens %s skill details as text", async (status) => {
  get.mockResolvedValue({
    response: new Response(),
    data: { goal: "Math", skills: [{ ...skill, status }] },
  });
  page();
  fireEvent.click(await screen.findByText("Vectors"));
  await screen.findByText(skill.description);
  expect(get).toHaveBeenCalledWith("/goals/{goal_id}/roadmap", {
    params: { path: { goal_id: goalId } },
  });
});

it("rejects malformed goal ids without fetching", () => {
  page("abc");
  screen.getByText("Goal not found");
  expect(screen.getByRole("link").getAttribute("href")).toBe("/start");
  expect(get).not.toHaveBeenCalled();
});
it.each(["0", "Wed, 21 Oct 2015 07:28:00 GMT", undefined, "1.5", "-1"])(
  "uses a generic server message for Retry-After %s",
  async (value) => {
    get.mockResolvedValue({
      response: new Response(null, {
        status: 503,
        headers: value ? { "Retry-After": value } : {},
      }),
    });
    page();
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Service unavailable. Try again in a moment.",
    );
  },
);
it("explains cookies when session recovery fails", async () => {
  get.mockResolvedValue({
    response: new Response(null, { status: 401 }),
    error: { detail: "session_required" },
  });
  page();
  await screen.findByText(
    "We couldn't start a session. Make sure cookies are allowed.",
  );
  expect(get).toHaveBeenCalledTimes(2);
});
it("keeps the map after a failed background refetch", async () => {
  get
    .mockResolvedValueOnce({
      response: new Response(),
      data: { goal: "Math", skills: [{ ...skill, status: "open" }] },
    })
    .mockRejectedValueOnce(new Error("offline"));
  const client = page();
  await screen.findByText("Vectors");
  await act(async () => {
    await client.invalidateQueries();
  });
  await waitFor(() =>
    expect(client.getQueryState(["roadmap", goalId])?.status).toBe("error"),
  );
  screen.getByText("Vectors");
  expect(screen.queryByRole("alert")).toBeNull();
});
