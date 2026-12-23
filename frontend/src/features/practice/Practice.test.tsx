// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppRoutes } from "@/app/router";

const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PUT: vi.fn() }));
vi.mock("@/features/progress/ProgressHeader", () => ({
  ProgressHeader: () => null,
}));
vi.mock("@/api/client", () => ({ api }));

const id = "e3481d32-ef94-48de-9339-91303a84dd7d";
const other = "f3481d32-ef94-48de-9339-91303a84dd7d";
const TASK = "/skills/{skill_id}/homework";
const SUBMIT = "/homework/{homework_id}/submit";
const video = {
  id: "v",
  youtube_id: "abcdefghijk",
  title: "Dot products",
  source_name: "MIT",
};
const task = {
  id: "h",
  skill_id: id,
  title: "Compare two songs",
  task: "Describe each song as a vector.",
  steps: ["Pick two songs", "Write the numbers"],
  criteria: ["Uses two vectors", "Names the angle"],
  minutes: 25,
  hint: "Start with tempo.",
  practice_done: false,
  attempts: 0,
};
const review = {
  passed: false,
  criteria: [
    { criterion: "Uses two vectors", met: true, comment: "Both are there." },
    { criterion: "Names the angle", met: false, comment: "No angle yet." },
  ],
  summary: "A good start.",
  next_step: "Add the angle.",
  xp_earned: 0,
};
const answer = "Two songs, two vectors, one angle.";

const ok = (data: unknown) => ({ response: new Response(), data });
const fail = (status: number, detail: string, wait = "") => ({
  response: new Response(null, { status, headers: { "Retry-After": wait } }),
  error: { detail },
});
type Reply = () => unknown;
let replies: Record<string, Reply>;
const sent = (path: string) =>
  api.POST.mock.calls.filter(([called]) => called === path);

let go: (to: string) => void;
function Navigator() {
  const navigate = useNavigate();
  go = (to) => void navigate(to);
  return null;
}
async function open() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/skills/" + id]}>
        <Navigator />
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
    { reactStrictMode: true },
  );
  await screen.findByRole("button", { name: "Get a practice task" });
  return client;
}
const getTask = () =>
  fireEvent.click(screen.getByRole("button", { name: "Get a practice task" }));
const field = () => screen.getByLabelText<HTMLTextAreaElement>("Your answer");
const send = (name = "Submit for review") =>
  fireEvent.click(screen.getByRole("button", { name }));
async function write() {
  getTask();
  await screen.findByRole("heading", { name: task.title });
  fireEvent.change(field(), { target: { value: "  " + answer + "\n" } });
}

beforeEach(() => {
  replies = { [TASK]: () => ok(task), [SUBMIT]: () => ok(review) };
  api.GET.mockImplementation(async () =>
    ok({ skill_status: "open", skill_name: "Vectors", video }),
  );
  api.POST.mockImplementation(
    async (path: string) => replies[path]?.() ?? ok({}),
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("asks for a task once, only after a click, and shows all of it", async () => {
  await open();
  expect(api.POST).not.toHaveBeenCalled();
  const button = screen.getByRole("button", { name: "Get a practice task" });
  act(() => {
    button.click();
    button.click();
  });
  const title = await screen.findByRole("heading", { name: task.title });
  expect(sent(TASK)).toHaveLength(1);
  expect(sent(TASK)[0]![1].params).toEqual({ path: { skill_id: id } });
  expect(document.activeElement).toBe(title);
  for (const text of [
    "AI-generated task. It can contain mistakes.",
    "About 25 minutes",
    task.task,
    ...task.steps,
    ...task.criteria,
  ])
    screen.getByText(text);
  expect(screen.queryByText("Practice passed")).toBeNull();

  expect(screen.queryByText(task.hint)).toBeNull();
  const hint = screen.getByRole("button", { name: "Show hint" });
  fireEvent.click(hint);
  screen.getByText(task.hint);
  expect(hint.getAttribute("aria-expanded")).toBe("true");
});
it("marks a task that was passed earlier", async () => {
  replies[TASK] = () => ok({ ...task, practice_done: true });
  await open();
  getTask();
  await screen.findByText("Practice passed");
});
it("sends a trimmed answer once and shows the review of each criterion", async () => {
  const client = await open();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  await write();
  fireEvent.click(screen.getByRole("radio", { name: "Code" }));
  expect(field().className).toContain("font-mono");
  act(() => {
    screen.getByRole("button", { name: "Submit for review" }).click();
    screen.getByRole("button", { name: "Submit for review" }).click();
  });
  const result = await screen.findByRole("heading", {
    name: "Not passed yet · 1 of 2 criteria met",
  });
  expect(sent(SUBMIT)).toHaveLength(1);
  expect(sent(SUBMIT)[0]![1]).toMatchObject({
    params: { path: { homework_id: "h" } },
    body: { kind: "code", content: answer },
  });
  expect(document.activeElement).toBe(result);
  screen.getByText("AI review. It can make mistakes.");
  const items = screen
    .getByRole("list", { name: "Review by criterion" })
    .querySelectorAll("li");
  expect([...items].map((item) => item.textContent)).toEqual([
    "Uses two vectorsMet. Both are there.",
    "Names the angleNot met. No angle yet.",
  ]);
  screen.getByText(review.summary);
  screen.getByText(review.next_step);
  expect(screen.queryByText(/XP$/)).toBeNull();
  expect(invalidate).not.toHaveBeenCalled();
  // The text stays for another try.
  expect(field().value).toContain(answer);
});
it("passes on a second try, adds XP and refreshes the progress and the map", async () => {
  const client = await open();
  client.setQueryData(["roadmap", "map"], { skills: [{ id }] });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  await write();
  send();
  await screen.findByRole("heading", { name: /Not passed yet/ });
  replies[SUBMIT] = () =>
    ok({
      ...review,
      passed: true,
      criteria: review.criteria.map((c) => ({ ...c, met: true })),
      xp_earned: 30,
    });
  send();
  const result = await screen.findByRole("heading", {
    name: "Passed · 2 of 2 criteria met",
  });
  expect(document.activeElement).toBe(result);
  screen.getByText("+30 XP");
  screen.getByText("Practice passed");
  await waitFor(() => {
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["progress"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["roadmap", "map"] });
  });
});
it.each([
  [429, "rate_limited", "1500", /in 25 minutes/, "Submit for review"],
  [502, "ai_invalid_output", "", /Please try again/, "Try again"],
  [503, "ai_unavailable", "12", /in 12 seconds/, "Try again"],
])(
  "keeps the answer after %i and says when to come back",
  async (status, detail, wait, message, label) => {
    replies[SUBMIT] = () => fail(status, detail, wait);
    await open();
    await write();
    send();
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
    expect(field().value).toContain(answer);
    replies[SUBMIT] = () => ok(review);
    send(label);
    await screen.findByRole("heading", { name: /Not passed yet/ });
    expect(screen.queryByRole("alert")).toBeNull();
  },
);
it("offers no retry for a locked skill", async () => {
  replies[TASK] = () => fail(409, "skill_locked");
  await open();
  getTask();
  expect((await screen.findByRole("alert")).textContent).toMatch(/locked/);
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  getTask();
  expect(sent(TASK)).toHaveLength(1);
});
it("starts a session only after the server asks for one", async () => {
  let session = false;
  replies[TASK] = () => (session ? ok(task) : fail(401, "session_required"));
  replies["/session"] = () => {
    session = true;
    return ok(undefined);
  };
  await open();
  expect(sent("/session")).toHaveLength(0);
  getTask();
  await screen.findByRole("heading", { name: task.title });
  expect(sent("/session")).toHaveLength(1);
});
it("keeps the task and the answer when the student picks another video", async () => {
  replies["/skills/{skill_id}/videos/suggest"] = () =>
    ok({ videos: [{ ...video, id: "n", title: "Next" }] });
  api.PUT.mockResolvedValue(ok({ video_id: "n" }));
  await open();
  await write();
  fireEvent.click(screen.getByRole("button", { name: "Choose another video" }));
  const choose = await screen.findByRole("button", { name: "Choose Next" });
  choose.focus();
  fireEvent.click(choose);
  await screen.findByRole("button", { name: "Choose another video" });
  expect(field().value).toContain(answer);
  expect(sent(TASK)).toHaveLength(1);
  // The task must not take the focus a second time.
  expect(document.activeElement?.textContent).not.toBe(task.title);
});
it("shows nothing of one skill on another, even a late review", async () => {
  let finish: (reply: unknown) => void = () => {};
  replies[SUBMIT] = () => new Promise((resolve) => (finish = resolve));
  await open();
  await write();
  send();
  await screen.findByText("Reviewing your answer…");
  act(() => go("/skills/" + other));
  await screen.findByRole("button", { name: "Get a practice task" });
  await act(async () => finish(ok({ ...review, xp_earned: 30 })));
  expect(screen.queryByText(task.title)).toBeNull();
  expect(screen.queryByText(review.summary)).toBeNull();
  getTask();
  await screen.findByRole("heading", { name: task.title });
  expect(field().value).toBe("");
  expect(sent(TASK)[1]![1].params).toEqual({ path: { skill_id: other } });
});
it("updates the cached map and recovers XP after a lost first pass only once", async () => {
  const client = await open();
  const key = ["roadmap", "map"];
  client.setQueryData(key, { skills: [{ id, practice_done: false }] });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  await write();
  replies[SUBMIT] = () => ok({ ...review, passed: true });
  send();
  await screen.findByText("Practice passed");
  expect(client.getQueryData(key)).toEqual({
    skills: [{ id, practice_done: true }],
  });
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["progress"] }),
  );
  invalidate.mockClear();
  await act(async () => send());
  expect(sent(SUBMIT)).toHaveLength(2);
  expect(invalidate).not.toHaveBeenCalled();
});
it("does not show the previous review after a failed resubmission", async () => {
  await open();
  await write();
  send();
  await screen.findByText(review.summary);
  replies[SUBMIT] = () => fail(503, "ai_unavailable");
  send();
  await screen.findByRole("alert");
  expect(screen.queryByText(review.summary)).toBeNull();
});
