// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GoalPage } from "@/pages/GoalPage";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/client", () => ({ api: { GET: get, POST: post } }));
// The map itself is tested elsewhere; the narrow list needs no canvas.
vi.mock("@/lib/useMediaQuery", () => ({ useMediaQuery: () => true }));

const goalId = "e3481d32-ef94-48de-9339-91303a84dd7d";
const otherId = "e3481d32-ef94-48de-9339-91303a84dd7e";
const startPath = "/goals/{goal_id}/placement";
const submitPath = "/placements/{placement_id}/submit";
const openLabel = "I already know some of this";

const ok = <T,>(data: T) => ({ response: new Response(), data });
const fail = (status: number, detail: string, headers?: HeadersInit) => ({
  response: new Response(null, { status, headers }),
  error: { detail },
});
const question = (skill: string, prompt: string) => ({
  skill_id: skill,
  skill_name: skill,
  prompt,
  options: ["Right", "Wrong"],
});
const questions = [
  question("Exposure", "Q1"),
  question("Exposure", "Q2"),
  question("Lenses", "Q3"),
  question("Lenses", "Q4"),
];
const test = (submitted = false, skipped: string[] = []) =>
  ok({
    placement_id: "p1",
    submitted,
    questions,
    skipped_skill_ids: skipped,
  });
const result = (skipped: string[], unlocked: string[] = []) =>
  ok({ skipped_skill_ids: skipped, unlocked_skill_ids: unlocked });

// What the server says about the map; a test changes it when the server would.
let statuses: Record<string, string>;
const map = (id: string) =>
  ok({
    goal_id: id,
    goal: id === goalId ? "Photography" : "Cooking",
    skills: Object.entries(statuses).map(([name, status]) => ({
      id: name,
      name,
      description: "",
      status,
      requires: [],
      practice_done: false,
    })),
  });

beforeEach(() => {
  statuses = { Exposure: "open", Lenses: "locked", Light: "locked" };
  get.mockImplementation(async (_, { params }) => map(params.path.goal_id));
});
afterEach(() => {
  cleanup();
  get.mockReset();
  post.mockReset();
});

const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { level: 1, name });
const pick = (name: string) =>
  fireEvent.click(screen.getByRole("radio", { name }));

function Other() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => void navigate("/goals/" + otherId)}>Other</button>
      <button onClick={() => void navigate("/lesson")}>Lesson</button>
      <button onClick={() => void navigate("/goals/" + goalId)}>First</button>
    </>
  );
}
async function openMap() {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/goals/" + goalId]}>
        <Other />
        <Routes>
          <Route path="/goals/:id" element={<GoalPage />} />
          <Route path="/lesson" element={<h1>A lesson</h1>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await heading("Photography");
  return client;
}
/** Opens the test and answers everything but the last "Finish the test". */
async function answerAll() {
  post.mockResolvedValueOnce(test());
  const client = await openMap();
  click(openLabel);
  click("Start the test");
  for (const [i, { prompt }] of questions.entries()) {
    await heading(prompt);
    pick(i === 3 ? "Wrong" : "Right");
    if (i < 3) click("Next");
  }
  return client;
}

it("explains the rules before anything is sent", async () => {
  await openMap();
  click(openLabel);
  expect(document.activeElement).toBe(
    await heading("Skip what you already know"),
  );
  screen.getByText(/AI writes the questions/);
  screen.getByText(/both answers about a skill are right/);
  screen.getByText(/no XP/);
  screen.getByText(/only once/);
  expect(post).not.toHaveBeenCalled();
  click("Back to map");
  expect(document.activeElement).toBe(await heading("Photography"));
  expect(post).not.toHaveBeenCalled();
});

it("is not offered when every skill is completed or there are no skills", async () => {
  statuses = { Exposure: "done" };
  await openMap();
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
  cleanup();
  statuses = {};
  await openMap();
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("sends the answers in order, names the skipped skills and updates the map", async () => {
  const client = await answerAll();
  expect(post.mock.calls[0]).toEqual([
    startPath,
    expect.objectContaining({ params: { path: { goal_id: goalId } } }),
  ]);
  screen.getByText("Lenses");
  const refreshed = vi.spyOn(client, "invalidateQueries");
  // The refresh of the map never ends, so the page shows what the reply itself said.
  get.mockReturnValue(new Promise(() => {}));
  post.mockResolvedValueOnce(result(["Exposure"], ["Lenses"]));
  click("Finish the test");
  const title = await heading("1 skill skipped");
  expect(document.activeElement).toBe(title);
  expect(post).toHaveBeenLastCalledWith(
    submitPath,
    expect.objectContaining({
      params: { path: { placement_id: "p1" } },
      body: { answers: [0, 0, 0, 1] },
    }),
  );
  const list = screen.getByRole("list", { name: "Skipped skills" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(1);
  within(list).getByText("Exposure");
  screen.getByText("1 skill unlocked");
  for (const queryKey of [["roadmap", goalId], ["today"], ["progress"]])
    expect(refreshed).toHaveBeenCalledWith({ queryKey });
  click("Back to map");
  await heading("Photography");
  screen.getByText("1 of 3 skills completed");
  expect(
    client
      .getQueryData<{ skills: { status: string }[] }>(["roadmap", goalId])
      ?.skills.map((skill) => skill.status),
  ).toEqual(["done", "open", "locked"]);
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("says when no skill was skipped", async () => {
  await answerAll();
  post.mockResolvedValueOnce(result([]));
  click("Finish the test");
  await heading("No skills skipped");
  expect(screen.queryByRole("list")).toBeNull();
  click("Back to map");
  await screen.findByText("0 of 3 skills completed");
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("shows the result instead of the questions when the test was taken before", async () => {
  await openMap();
  statuses.Exposure = "done";
  post.mockResolvedValueOnce(test(true, ["Exposure"]));
  click(openLabel);
  click("Start the test");
  await heading("1 skill skipped");
  expect(screen.queryByRole("radio")).toBeNull();
  click("Back to map");
  await screen.findByText("1 of 3 skills completed");
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("sends one request for a double click on start and on finish", async () => {
  post.mockResolvedValueOnce(test());
  await openMap();
  click(openLabel);
  const start = button("Start the test");
  act(() => {
    start.click();
    start.click();
  });
  for (const { prompt } of questions) {
    await heading(prompt);
    pick("Right");
    if (prompt !== "Q4") click("Next");
  }
  expect(post).toHaveBeenCalledTimes(1);
  post.mockResolvedValueOnce(result(["Exposure", "Lenses"], ["Light"]));
  const finish = button("Finish the test");
  act(() => {
    finish.click();
    finish.click();
  });
  await heading("2 skills skipped");
  expect(post).toHaveBeenCalledTimes(2);
});

it("names the wait when the AI is busy and starts again on request", async () => {
  post
    .mockResolvedValueOnce(fail(429, "rate_limited", { "Retry-After": "120" }))
    .mockResolvedValueOnce(test());
  await openMap();
  click(openLabel);
  click("Start the test");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "in 2 minutes",
  );
  click("Try again");
  await heading("Q1");
});

it("offers only the way back when nothing is left to skip", async () => {
  await openMap();
  post.mockResolvedValueOnce(fail(409, "nothing_to_place"));
  statuses = { Exposure: "done", Lenses: "done", Light: "done" };
  click(openLabel);
  click("Start the test");
  await screen.findByRole("alert");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  click("Back to map");
  await screen.findByText("3 of 3 skills completed");
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("keeps the answers after a failed submit and sends them again", async () => {
  await answerAll();
  post.mockRejectedValueOnce(new TypeError("offline"));
  click("Finish the test");
  await screen.findByRole("alert");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Wrong" }).checked,
  ).toBe(true);
  post.mockResolvedValueOnce(result(["Exposure"]));
  click("Finish the test");
  await heading("1 skill skipped");
  expect(post.mock.calls.at(-1)?.[1].body).toEqual({ answers: [0, 0, 0, 1] });
});

it("loads the saved result when the answers were already counted", async () => {
  await answerAll();
  post
    .mockRejectedValueOnce(new TypeError("lost reply"))
    .mockResolvedValueOnce(fail(409, "already_submitted"))
    .mockResolvedValueOnce(test(true, ["Exposure"]));
  click("Finish the test");
  await screen.findByRole("alert");
  click("Finish the test");
  await screen.findByRole("button", { name: "See the result" });
  click("See the result");
  await heading("1 skill skipped");
  expect(post.mock.calls.at(-1)?.[0]).toBe(startPath);
});

it("keeps the question and the answers when the student looks at the map", async () => {
  post.mockResolvedValueOnce(test());
  await openMap();
  click(openLabel);
  click("Start the test");
  await heading("Q1");
  pick("Wrong");
  click("Next");
  await heading("Q2");
  click("Back to map");
  await heading("Photography");
  click(openLabel);
  await heading("Q2");
  click("Back");
  await heading("Q1");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Wrong" }).checked,
  ).toBe(true);
  expect(post).toHaveBeenCalledTimes(1);
});

it("finishes a submit on the map when the student does not wait for it", async () => {
  await answerAll();
  let finish!: (value: unknown) => void;
  post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  click("Finish the test");
  click("Back to map");
  await heading("Photography");
  statuses.Exposure = "done";
  await act(async () => finish(result(["Exposure"])));
  await screen.findByText("1 of 3 skills completed");
  expect(screen.queryByRole("button", { name: openLabel })).toBeNull();
});

it("reads the map again after the student left the page during a submit", async () => {
  const client = await answerAll();
  let resolve!: (value: unknown) => void;
  get.mockReturnValueOnce(new Promise((done) => (resolve = done)));
  const oldMap = map(goalId);
  const read = client.refetchQueries({ queryKey: ["roadmap", goalId] });
  post.mockReturnValueOnce(new Promise(() => {}));
  click("Finish the test");
  statuses.Exposure = "done";
  click("Lesson");
  await heading("A lesson");
  resolve(oldMap);
  await read;
  click("First");
  await screen.findByText("1 of 3 skills completed");
});

it("does not carry a waiting test over to another map", async () => {
  let finish!: (value: unknown) => void;
  post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  await openMap();
  click(openLabel);
  click("Start the test");
  await heading("Preparing your questions");
  click("Other");
  await heading("Cooking");
  await act(async () => finish(test()));
  await waitFor(() => button(openLabel));
  expect(screen.queryByRole("radio")).toBeNull();
});

it("renews the session only once and keeps the answers on a second 401", async () => {
  await answerAll();
  const unauthorized = fail(401, "session_required");
  post
    .mockResolvedValueOnce(unauthorized)
    .mockResolvedValueOnce(ok({}))
    .mockResolvedValueOnce(unauthorized);
  click("Finish the test");
  await screen.findByRole("alert");
  expect(post.mock.calls.map(([path]) => path)).toEqual([
    startPath,
    submitPath,
    "/session",
    submitPath,
  ]);
  expect(post.mock.calls[3]?.[1].body).toEqual({ answers: [0, 0, 0, 1] });
  expect(get).toHaveBeenCalledTimes(1);
});

it.each([400, 404])(
  "reloads after submit status %i without mixing tests",
  async (status) => {
    await answerAll();
    post
      .mockResolvedValueOnce(
        fail(status, status === 400 ? "invalid_answer" : "placement_not_found"),
      )
      .mockResolvedValueOnce(ok({ ...test().data, placement_id: "p2" }));
    click("Finish the test");
    await screen.findByRole("alert");
    click("Reload the test");
    await heading("Q1");
    expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  },
);
