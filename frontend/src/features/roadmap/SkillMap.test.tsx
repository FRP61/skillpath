// @vitest-environment jsdom
import {
  act,
  waitFor,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRoutes } from "@/app/router";
import { CIRCLE_CENTER_Y } from "@/lib/roadmap-layout";
import { SkillDetails } from "./SkillDetails";
import SkillMap from "./SkillMap";
import { SkillRoute } from "./SkillRoute";
const get = vi.hoisted(() => vi.fn());
vi.mock("@/features/progress/ProgressHeader", () => ({
  ProgressHeader: () => null,
}));
vi.mock("@/api/client", () => ({
  api: { GET: get, POST: async () => ({ response: new Response() }) },
}));
function stubResizeObserver() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}
stubResizeObserver();
afterEach(() => {
  cleanup();
  get.mockReset();
  vi.unstubAllGlobals();
  stubResizeObserver();
});
const skill = {
  id: "a",
  name: "Vectors",
  description: "<b>Learn</b>",
  requires: [],
  practice_done: false,
};
it.each([
  ["done", "Vectors, completed", "lucide-check"],
  ["open", "Vectors, open", null],
  ["locked", "Vectors, locked", "lucide-lock"],
] as const)("shows a %s skill by name and icon", (status, name, icon) => {
  render(<SkillMap skills={[{ ...skill, status }]} onSelect={vi.fn()} />);
  const button = screen.getByRole("button", { name });
  const classes = button.querySelector("svg")?.getAttribute("class") ?? null;
  if (icon) expect(classes).toContain(icon);
  else expect(classes).toBeNull();
});
it("marks only the selected skill and reports clicks", () => {
  const select = vi.fn();
  render(
    <SkillMap
      skills={[
        { ...skill, status: "open" },
        { ...skill, id: "b", name: "Matrices", status: "locked" },
      ]}
      selectedId="a"
      onSelect={select}
    />,
  );
  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed");
  expect(pressed("Vectors, open")).toBe("true");
  expect(pressed("Matrices, locked")).toBe("false");
  fireEvent.click(screen.getByText("Matrices"));
  expect(select).toHaveBeenCalledWith("b", false);
});
it("attaches edges at the center line of the circle", () => {
  const { container } = render(
    <SkillMap skills={[{ ...skill, status: "open" }]} onSelect={vi.fn()} />,
  );
  const handles = container.querySelectorAll<HTMLElement>(
    ".react-flow__handle",
  );
  expect([...handles].map((h) => h.style.top)).toEqual(
    Array(2).fill(CIRCLE_CENTER_Y + "px"),
  );
});
it("draws no controls or background grid around the map", () => {
  const { container } = render(
    <SkillMap skills={[{ ...skill, status: "open" }]} onSelect={vi.fn()} />,
  );
  expect(
    container.querySelector(".react-flow__controls, .react-flow__background"),
  ).toBeNull();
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
  expect(
    screen.getByRole("link", { name: "Set another goal" }).getAttribute("href"),
  ).toBe("/start");
});
it.each(["open", "done"])("opens %s skill details as text", async (status) => {
  get.mockResolvedValue({
    response: new Response(),
    data: { goal: "Math", skills: [{ ...skill, status }] },
  });
  page();
  fireEvent.click(await screen.findByRole("button", { name: /^Vectors/ }));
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
  await screen.findByRole("button", { name: /^Vectors/ });
  await act(async () => {
    await client.invalidateQueries();
  });
  await waitFor(() =>
    expect(client.getQueryState(["roadmap", goalId])?.status).toBe("error"),
  );
  screen.getByRole("button", { name: /^Vectors/ });
  expect(screen.queryByRole("alert")).toBeNull();
});

const chain = [
  { ...skill, status: "done" },
  {
    ...skill,
    id: "b",
    name: "Matrices",
    description: "Rows",
    requires: ["a"],
    status: "open",
  },
  {
    ...skill,
    id: "c",
    name: "Filters",
    description: "Blur",
    requires: ["a", "b"],
    status: "locked",
  },
];
function loadChain(skills: unknown[] = chain) {
  get.mockResolvedValue({
    response: new Response(),
    data: { goal: "Computer Vision", skills },
  });
  page();
}
it("counts completed skills and links back to the goal question", async () => {
  loadChain();
  await screen.findByRole("heading", { level: 1, name: "Computer Vision" });
  screen.getByText("1 of 3 skills completed");
  expect(
    screen.getByRole("link", { name: "Back to start" }).getAttribute("href"),
  ).toBe("/start");
});
it("selects the first open skill on load", async () => {
  loadChain();
  await screen.findByRole("heading", { level: 2, name: "Matrices" });
  screen.getByText("Rows");
  expect(
    screen.getByRole("link", { name: "Open lesson" }).getAttribute("href"),
  ).toBe("/skills/b");
  for (const step of ["Video", "Ask the tutor", "Quiz"]) screen.getByText(step);
});
it("selects the first skill when none is open", async () => {
  loadChain(chain.map((s) => ({ ...s, status: "done" })));
  await screen.findByRole("heading", { level: 2, name: "Vectors" });
});
it("tells what to finish first for a locked skill instead of linking to it", async () => {
  loadChain();
  fireEvent.click(await screen.findByRole("button", { name: /^Filters/ }));
  await screen.findByRole("heading", { level: 2, name: "Filters" });
  // Vectors is already done, so only Matrices is left.
  screen.getByText("Finish Matrices first");
  expect(screen.queryByRole("link", { name: "Open lesson" })).toBeNull();
});
it("shows a plain list instead of React Flow on a narrow screen", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  loadChain();
  const list = await screen.findByRole("list", { name: "Skill map" });
  expect(document.querySelector(".react-flow")).toBeNull();
  expect(
    within(list)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label")),
  ).toEqual(["Vectors, completed", "Matrices, open", "Filters, locked"]);
  fireEvent.click(within(list).getByText("Filters"));
  await screen.findByRole("heading", { level: 2, name: "Filters" });
});

it("uses the first status for duplicate ids in the panel and count", async () => {
  loadChain([
    { ...skill, status: "locked" },
    { ...skill, status: "open" },
  ]);
  await screen.findByRole("button", { name: "Vectors, locked" });
  expect(screen.queryByRole("link", { name: "Open lesson" })).toBeNull();
  screen.getByText("0 of 1 skills completed");
});

it("keeps a picked skill and refreshes its lesson access", async () => {
  get
    .mockResolvedValueOnce({
      response: new Response(),
      data: { goal: "Math", skills: chain },
    })
    .mockResolvedValueOnce({
      response: new Response(),
      data: {
        goal: "Math",
        skills: chain.map((s) => ({
          ...s,
          status: s.id === "c" ? "open" : "done",
        })),
      },
    });
  const client = page();
  fireEvent.click(
    await screen.findByRole("button", { name: "Filters, locked" }),
  );
  await act(async () => {
    await client.invalidateQueries();
  });
  await screen.findByRole("button", { name: "Filters, open", pressed: true });
  expect(
    screen.getByRole("link", { name: "Open lesson" }).getAttribute("href"),
  ).toBe("/skills/c");
  screen.getByText("2 of 3 skills completed");
});

it("reveals details on repeated taps but keeps keyboard focus in view", async () => {
  const scroll = vi.fn();
  loadChain();
  const button = await screen.findByRole("button", {
    name: "Vectors, completed",
  });
  screen
    .getByRole("heading", { level: 2 })
    .closest("[aria-live]")!.scrollIntoView = scroll;
  fireEvent.click(button, { detail: 1 });
  fireEvent.click(button, { detail: 1 });
  expect(scroll).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Filters, locked" }), {
    detail: 0,
  });
  expect(scroll).toHaveBeenCalledTimes(2);
});
it("marks a passed practice on the map, on the phone route and in the skill panel", () => {
  const skills = [
    { ...skill, status: "open" as const, practice_done: true },
    { ...skill, id: "b", name: "Matrices", status: "done" as const },
  ];
  for (const Map of [SkillMap, SkillRoute]) {
    const { unmount } = render(<Map skills={skills} onSelect={vi.fn()} />);
    const passed = screen.getByRole("button", {
      name: "Vectors, open, practice passed",
    });
    expect(passed.querySelector('[data-slot="practice"]')).toBeTruthy();
    const plain = screen.getByRole("button", { name: "Matrices, completed" });
    expect(plain.querySelector('[data-slot="practice"]')).toBeNull();
    unmount();
  }
  for (const [index, name] of ["Practice passed", "Practice"].entries()) {
    const { unmount } = render(
      <MemoryRouter>
        <SkillDetails skill={skills[index]!} skills={skills} />
      </MemoryRouter>,
    );
    expect(
      screen.getAllByRole("listitem").map((item) => item.textContent),
    ).toEqual(["Video", "Ask the tutor", "Quiz", name]);
    unmount();
  }
});
