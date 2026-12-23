// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { Start } from "@/pages/Start";
import { StartFlow } from "./StartFlow";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ api: { POST: post } }));
afterEach(() => {
  cleanup();
  post.mockReset();
});

const questions = Array.from({ length: 8 }, (_, i) => ({
  prompt: `Prompt ${i + 1}`,
  options: ["A", "B", "C", "D"],
}));
const test = (id = "t1") => ({
  response: new Response(),
  data: { test_id: id, questions },
});
const result = {
  response: new Response(),
  data: { correct: 6, total: 8, level: "some", current_level: null },
};
const created = {
  response: new Response(null, { status: 201 }),
  data: { goal_id: "123" },
};
const failure = (status: number, detail = "x", headers = {}) => ({
  response: new Response(null, { status, headers }),
  error: { detail },
});
const text = "Learn photography";
const onCreated = vi.fn();
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string | RegExp) =>
  screen.findByRole("heading", { level: 1, name });
async function focused(name: string | RegExp) {
  const target = await heading(name);
  expect(document.activeElement).toBe(target);
}
const paths = () => post.mock.calls.map(([path]) => path);
const alertText = async () => (await screen.findByRole("alert")).textContent;

function open(button: string, goal = text) {
  onCreated.mockReset();
  render(<StartFlow onCreated={onCreated} />, { reactStrictMode: true });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: goal } });
  click(button);
}
/** Answers from the shown question to the last one, always the second option. */
async function answerFrom(first: number) {
  for (let n = first; n <= 8; n++) {
    await heading(`Prompt ${n}`);
    fireEvent.click(screen.getByRole("radio", { name: "B" }));
    click(n < 8 ? "Next" : "Finish the test");
  }
}

it("skips the test without any request and creates the map", async () => {
  open("Skip the test", " " + text + " ");
  await focused(/how much/i);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("radio", { name: "Some experience" }));
  post.mockResolvedValue(created);
  click("Create my skill map");
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith("123"));
  expect(post).toHaveBeenCalledExactlyOnceWith(
    "/goals",
    expect.objectContaining({ body: { text, level: "some" } }),
  );
});

it("sends one goal for two submits before a re-render", async () => {
  open("Skip the test");
  post.mockResolvedValue(created);
  const form = screen
    .getByRole<HTMLButtonElement>("button", { name: "Create my skill map" })
    .closest("form")!;
  await act(async () => {
    fireEvent.submit(form);
    fireEvent.submit(form);
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(onCreated).toHaveBeenCalledTimes(1);
});

it("sends the trimmed job posting with the goal", async () => {
  onCreated.mockReset();
  render(<StartFlow onCreated={onCreated} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  click("Add a job posting (optional)");
  const posting = "Photographer wanted. ".repeat(3).trim();
  fireEvent.change(screen.getByLabelText("Job posting (optional)"), {
    target: { value: `\n ${posting} ` },
  });
  click("Skip the test");
  post.mockResolvedValue(created);
  click("Create my skill map");
  await waitFor(() => expect(onCreated).toHaveBeenCalled());
  expect(post.mock.calls[0]![1].body).toEqual({
    text,
    level: "beginner",
    job_posting: posting,
  });
});

it("asks one question at a time, keeps answers on the way back and submits them", async () => {
  post.mockResolvedValueOnce(test());
  open("Take the level test");
  await heading("Preparing your level test");
  expect(post).toHaveBeenCalledExactlyOnceWith(
    "/level-tests",
    expect.objectContaining({ body: { text } }),
  );
  const first = await heading("Prompt 1");
  expect(document.activeElement).toBe(first);
  screen.getByRole("group", { name: /Question 1 of 8.*Prompt 1/ });
  screen.getByText("AI-generated test. It can contain mistakes.");
  expect(
    screen.getByRole("button", { name: "Next" }).hasAttribute("disabled"),
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "C" }));
  click("Next");
  await focused("Prompt 2");
  click("Back");
  await heading("Prompt 1");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "C" }).checked,
  ).toBe(true);
  click("Next");
  post.mockResolvedValueOnce(result);
  await answerFrom(2);
  await focused("6 of 8 correct");
  expect(post).toHaveBeenLastCalledWith(
    "/level-tests/{test_id}/submit",
    expect.objectContaining({
      params: { path: { test_id: "t1" } },
      body: { answers: [2, 1, 1, 1, 1, 1, 1, 1] },
    }),
  );
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Some experience" })
      .checked,
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Beginner" }));
  post.mockResolvedValueOnce(created);
  click("Create my skill map");
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith("123"));
  expect(post.mock.calls.at(-1)![1].body).toEqual({ text, level: "beginner" });
});

it("ignores a test that arrives after the skip", async () => {
  let finish!: (value: unknown) => void;
  post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  open("Take the level test");
  await heading("Preparing your level test");
  click("Skip the test");
  await heading(/how much/i);
  await act(async () => finish(test()));
  await heading(/how much/i);
  expect(screen.queryByText("Prompt 1")).toBeNull();
});

it("ignores a result that arrives after the skip", async () => {
  let finish!: (value: unknown) => void;
  post
    .mockResolvedValueOnce(test())
    .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  open("Take the level test");
  await answerFrom(1);
  screen.getByText("Checking your answers…");
  click("Skip the test");
  await act(async () => finish(result));
  await heading(/how much/i);
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Beginner" }).checked,
  ).toBe(true);
});

it.each([
  [429, "in 37 seconds"],
  [503, "in 37 seconds"],
  [502, "in 37 seconds"],
] as const)(
  "explains a %i before the test and offers a retry, a skip and the goal",
  async (status, message) => {
    post.mockResolvedValue(failure(status, "x", { "Retry-After": "37" }));
    open("Take the level test");
    expect(await alertText()).toContain(message);
    await focused("The test is not ready");
    post.mockResolvedValueOnce(test());
    click("Try again");
    await heading("Prompt 1");
    click("Change goal");
    await focused(/what goal/i);
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(text);
    click("Skip the test");
    await heading(/how much/i);
  },
);

it("keeps the answers when the connection drops on submit", async () => {
  post
    .mockResolvedValueOnce(test())
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce(result);
  open("Take the level test");
  await answerFrom(1);
  expect(await alertText()).toContain("connection");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "B" }).checked,
  ).toBe(true);
  click("Finish the test");
  await heading("6 of 8 correct");
  expect(paths().filter((path) => path === "/level-tests")).toHaveLength(1);
});

it.each([
  [409, "already_submitted"],
  [404, "level_test_not_found"],
])("offers a new test on %i %s", async (status, detail) => {
  post
    .mockResolvedValueOnce(test())
    .mockResolvedValueOnce(failure(status, detail))
    .mockResolvedValueOnce(test("t2"));
  open("Take the level test");
  await answerFrom(1);
  await screen.findByRole("alert");
  screen.getByRole("button", { name: "Skip the test" });
  expect(screen.queryByRole("button", { name: "Finish the test" })).toBeNull();
  click("Back");
  click("Next");
  click("Take a new test");
  await heading("Prompt 1");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "B" }).checked,
  ).toBe(false);
});

it("reloads the same test on invalid_answer and keeps the answers", async () => {
  post
    .mockResolvedValueOnce(test())
    .mockResolvedValueOnce(failure(400, "invalid_answer"))
    .mockResolvedValueOnce(test());
  open("Take the level test");
  await answerFrom(1);
  click(
    await screen.findByText("Reload the test").then(() => "Reload the test"),
  );
  await heading("Prompt 1");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "B" }).checked,
  ).toBe(true);
});

it("resets the tested level only when the goal changes", async () => {
  post.mockResolvedValueOnce(test()).mockResolvedValueOnce(result);
  open("Take the level test");
  await answerFrom(1);
  await heading("6 of 8 correct");
  click("Change goal");
  click("Skip the test");
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Some experience" })
      .checked,
  ).toBe(true);
  click("Change goal");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Piano" } });
  click("Skip the test");
  post.mockResolvedValueOnce(created);
  click("Create my skill map");
  await waitFor(() => expect(onCreated).toHaveBeenCalled());
  expect(post.mock.calls.at(-1)![1].body).toEqual({
    text: "Piano",
    level: "beginner",
  });
});

it.each([
  [503, "in 37 seconds"],
  [429, "in 37 seconds"],
  [502, "in 37 seconds"],
  [422, "Check your goal"],
] as const)(
  "explains a %i on creating the map and keeps the choice",
  async (status, message) => {
    post.mockResolvedValue(failure(status, "x", { "Retry-After": "37" }));
    open("Skip the test");
    fireEvent.click(screen.getByRole("radio", { name: "Some experience" }));
    click("Create my skill map");
    expect(await alertText()).toContain(message);
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: "Some experience" })
        .checked,
    ).toBe(true);
  },
);

it("suggests allowing cookies after a second 401", async () => {
  const required = failure(401, "session_required");
  post
    .mockResolvedValueOnce(required)
    .mockResolvedValueOnce({ response: new Response() })
    .mockResolvedValue(required);
  open("Take the level test");
  expect(await alertText()).toContain("Allow cookies");
  expect(paths()).toEqual(["/level-tests", "/session", "/level-tests"]);
});

it("shares the session of a skipped test with the new goal", async () => {
  const required = failure(401, "session_required");
  let finish: ((value: unknown) => void) | undefined;
  post.mockImplementation(async (path: string) => {
    if (path === "/session")
      return new Promise((resolve) => (finish = resolve));
    return paths().filter((p) => p === "/goals").length > 1
      ? created
      : required;
  });
  open("Take the level test");
  await waitFor(() => expect(paths()).toContain("/session"));
  click("Skip the test");
  click("Create my skill map");
  await act(async () => finish?.({ response: new Response() }));
  await waitFor(() => expect(onCreated).toHaveBeenCalledWith("123"));
  expect(paths()).toEqual(["/level-tests", "/session", "/goals", "/goals"]);
});

it("opens the map after a network error and a retry", async () => {
  post.mockRejectedValueOnce(new TypeError()).mockResolvedValue(created);
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <Routes>
        <Route path="/start" element={<Start />} />
        <Route path="/goals/123" element={<p>Destination</p>} />
      </Routes>
    </MemoryRouter>,
  );
  // The first screen must not move the focus.
  expect(document.activeElement).toBe(document.body);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  click("Skip the test");
  click("Create my skill map");
  expect(await alertText()).toContain("connection");
  click("Create my skill map");
  await screen.findByText("Destination");
});
