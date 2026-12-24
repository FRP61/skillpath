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
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
const id = "e3481d32-ef94-48de-9339-91303a84dd7d";
const video = {
  id: "a",
  youtube_id: "abcdefghijk",
  title: "Vectors",
  source_name: "MIT",
};
const next = { ...video, id: "b", title: "Next" };
const first = {
  index: 0,
  type: "choice",
  prompt: "Sum?",
  options: ["One", "Two"],
  answered: true,
  correct: false,
  choice_index: 0,
  correct_index: 1,
  explanation: "One plus one",
  start_seconds: 12,
};
const second = {
  index: 1,
  type: "true_false",
  prompt: "Equal?",
  options: ["True", "False"],
  answered: false,
};
const quiz = { quiz_id: "q", video_id: "a", questions: [first, second] };
const answer = {
  correct: true,
  correct_index: 0,
  explanation: "Same value",
  xp_earned: 10,
  already_answered: false,
  quiz_complete: true,
  passed: false,
  unlocked_skill_ids: [],
  start_seconds: null,
};
const start = vi.fn<() => Promise<Response>>();
const submit = vi.fn<(r: Request) => Promise<Response>>();
const progress = vi.fn<() => Response | Promise<Response>>();
const retry = vi.fn<() => Response>();
const suggest = vi.fn<() => Promise<Response>>();
const lessonRead = vi.fn<() => Response>();
const seek = vi.fn();
const requests: Request[] = [];
// The API client keeps the fetch it saw when it was first imported, so every test
// in this file goes through the first stub. State it reads must live here.
let selected = video;
const stats = {
  level: 2,
  xp: 120,
  xp_into_level: 20,
  xp_for_next_level: 80,
  streak_days: 3,
};
async function open(path = "/skills/" + id, ready = true) {
  vi.stubGlobal(
    "Request",
    class extends Request {
      constructor(input: string, init?: RequestInit) {
        super(new URL(input, location.origin), init);
      }
    },
  );
  vi.stubGlobal("YT", {
    Player: class {
      constructor(
        _: unknown,
        o: { events: { onReady: () => void; onError: () => void } },
      ) {
        // YouTube calls back later, once the constructor has returned.
        queueMicrotask(ready ? o.events.onReady : o.events.onError);
      }
      seekTo = seek;
      playVideo = vi.fn();
      destroy = vi.fn();
    },
  });
  selected = video;
  vi.stubGlobal("fetch", async (r: Request) => {
    requests.push(r);
    if (r.url.includes("/me/progress"))
      return progress() ?? Response.json(stats);
    if (r.url.endsWith("/quiz")) return start() ?? Response.json(quiz);
    if (r.url.endsWith("/answer")) return submit(r) ?? Response.json(answer);
    if (r.url.endsWith("/retry"))
      return (
        retry() ??
        Response.json({ detail: "retry_not_allowed" }, { status: 409 })
      );
    if (r.url.endsWith("/suggest"))
      return suggest() ?? Response.json({ videos: [next] });
    if (r.url.endsWith("/goals"))
      return Response.json({ goal_id: id }, { status: 201 });
    if (r.url.endsWith("/roadmap"))
      return Response.json({ goal: "Math", skills: [] });
    if (r.url.endsWith("/lesson"))
      return (
        lessonRead() ?? Response.json({ video: selected, skill_status: "open" })
      );
    if (r.method === "PUT") selected = next;
    return Response.json({ video: selected, skill_status: "open" });
  });
  const { AppRoutes } = await import("@/app/router");
  const client = new QueryClient();
  client.setQueryData(["roadmap", "map"], { skills: [{ id }] });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  if (path.startsWith("/skills/")) {
    await screen.findByText("Start quiz");
    await waitFor(() =>
      expect(screen.getByText("Start quiz").matches(":disabled")).toBe(false),
    );
  }
  return client;
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  requests.length = 0;
});
it("resumes on demand, seeks, submits once, refreshes XP and reloads a conflicting retry", async () => {
  progress
    .mockImplementationOnce(() => Response.json(stats))
    .mockImplementation(() =>
      Response.json({
        ...stats,
        xp: 130,
        xp_into_level: 30,
        xp_for_next_level: 70,
      }),
    );
  await open();
  await screen.findByText("120 XP");
  expect(start).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByText("Start quiz"));
  await screen.findByText("Incorrect");
  screen.getByText("One plus one");
  expect(screen.queryByText("Try again")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /00:12/ }));
  await waitFor(() => expect(seek).toHaveBeenCalledWith(12, true));
  const button = screen.getByText("True");
  act(() => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  await screen.findByText("Correct");
  expect(submit).toHaveBeenCalledOnce();
  expect(await submit.mock.calls[0]![0].json()).toEqual({
    question_index: 1,
    choice_index: 0,
  });
  screen.getByText("+10 XP");
  screen.getByText(/Failed.*1 of 2/);
  await screen.findByText("130 XP");
  fireEvent.click(screen.getByText("Try again"));
  await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
  await screen.findByText("True");
});
it("marks previous timestamps and refreshes the map and lesson on pass", async () => {
  start.mockResolvedValue(
    Response.json({
      ...quiz,
      video_id: video.youtube_id,
      questions: [{ ...first, correct: true, choice_index: 1 }, second],
    }),
  );
  submit.mockResolvedValue(
    Response.json({
      ...answer,
      passed: true,
      xp_earned: 60,
      unlocked_skill_ids: ["new"],
    }),
  );
  const client = await open();
  fireEvent.click(await screen.findByText("Start quiz"));
  await screen.findByText("From a previous video");
  expect(screen.queryByText(/00:12/)).toBeNull();
  fireEvent.click(screen.getByText("True"));
  await screen.findByText(/Passed.*2 of 2/);
  screen.getByText("1 skill unlocked");
  expect(screen.getByText("Back to skill map").getAttribute("href")).toBe(
    "/goals/map",
  );
  expect(screen.queryByText("Try again")).toBeNull();
  // The effect that refreshes the map can run just after the text appears.
  await waitFor(() =>
    expect(client.getQueryState(["roadmap", "map"])?.isInvalidated).toBe(true),
  );
  await waitFor(() =>
    expect(requests.filter((r) => r.url.endsWith("/lesson"))).toHaveLength(2),
  );
});
it("discards a delayed answer when switching videos", async () => {
  let finish!: (r: Response) => void;
  submit.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await open();
  fireEvent.click(await screen.findByText("Start quiz"));
  fireEvent.click(await screen.findByText("True"));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(screen.getByText("False").matches(":disabled")).toBe(true);
  fireEvent.click(screen.getByText("Choose another video"));
  fireEvent.click(await screen.findByRole("button", { name: "Choose Next" }));
  await screen.findByText("Next");
  await act(async () => finish(Response.json(answer)));
  screen.getByText("Start quiz");
  expect(screen.queryByText("Same value")).toBeNull();
});
it("leaves guests alone and refreshes after session creation", async () => {
  progress.mockImplementationOnce(() =>
    Response.json({ detail: "session_required" }, { status: 401 }),
  );
  const client = await open("/goals/unknown");
  await waitFor(() => expect(client.getQueryData(["progress"])).toBeNull());
  expect(requests.some((r) => r.url.endsWith("/session"))).toBe(false);
  expect(screen.queryByRole("progressbar")).toBeNull();
  const { sessionEvents } = await import("@/features/session/useSession");
  act(() => {
    sessionEvents.dispatchEvent(new Event("created"));
  });
  await screen.findByText("120 XP");
});
it("shows progress on the skill map after goal creation", async () => {
  await open("/start");
  expect(requests).toEqual([]);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Your learning goal" }),
    {
      target: { value: "Study math" },
    },
  );
  fireEvent.click(screen.getByRole("button", { name: "Skip the test" }));
  fireEvent.click(screen.getByRole("button", { name: "Create my skill map" }));
  await screen.findByText("120 XP");
});
it("falls back to UTC once", async () => {
  progress.mockImplementationOnce(() =>
    Response.json({ detail: "invalid_time_zone" }, { status: 400 }),
  );
  await open("/goals/unknown");
  expect(
    (await screen.findByRole("progressbar")).getAttribute("aria-valuenow"),
  ).toBe("20");
  expect(progress).toHaveBeenCalledTimes(2);
  expect(new URL(requests[1]!.url).searchParams.get("tz")).toBe("UTC");
  screen.getByText("Level 2");
  screen.getByText("3-day streak");
});

it("links to the correct second while playback is unavailable", async () => {
  start.mockResolvedValueOnce(Response.json(quiz));
  await open(undefined, false);
  fireEvent.click(await screen.findByText("Start quiz"));
  fireEvent.click(await screen.findByText("Jump to 00:12"));
  const link = await screen.findByRole("link", { name: /00:12/ });
  expect(link.getAttribute("href")).toBe(
    "https://www.youtube.com/watch?v=abcdefghijk&t=12s",
  );
});
it.each([
  [409, "skill_locked", /locked/],
  [409, "no_video_chosen", /Choose a video before/],
  [502, "ai_invalid_output", /valid quiz/],
  [503, "ai_unavailable", /12 seconds/],
  [404, "skill_not_found", /Skill not found/],
] as const)("explains %s %s", async (status, detail, message) => {
  start.mockResolvedValueOnce(
    Response.json({ detail }, { status, headers: { "Retry-After": "12" } }),
  );
  await open();
  fireEvent.click(await screen.findByText("Start quiz"));
  await screen.findByText(message);
  screen.getByRole("textbox", { name: "Your question" });
});
it("labels the quiz as AI-generated", async () => {
  await open();
  screen.getByText("AI-generated quiz. It can contain mistakes.");
});
it("does not offer a new attempt when the skill became locked", async () => {
  start
    .mockResolvedValueOnce(Response.json(failed))
    .mockResolvedValueOnce(
      Response.json({ detail: "skill_locked" }, { status: 409 }),
    );
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  // The retry answers retry_not_allowed, so the quiz is requested again.
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText(/locked/);
  expect(screen.queryByText("Try again")).toBeNull();
});
it("scores a restored quiz at the exact pass threshold", async () => {
  start.mockResolvedValueOnce(
    Response.json({
      ...quiz,
      questions: Array.from({ length: 5 }, (_, index) => ({
        ...first,
        index,
        correct: index < 3,
        choice_index: index < 3 ? 1 : 0,
      })),
    }),
  );
  await open();
  fireEvent.click(await screen.findByText("Start quiz"));
  await screen.findByText(/Passed.*3 of 5/);
  expect(screen.queryByText(/You earned/)).toBeNull();
  expect(screen.queryByText("Try again")).toBeNull();
});

const failed = { ...quiz, questions: [first] };
const passedQuiz = {
  ...quiz,
  questions: [{ ...first, correct: true, choice_index: 1 }],
};
const fresh = { ...quiz, questions: [{ ...second, index: 0 }] };
function unauthorized() {
  return Response.json({ detail: "session_required" }, { status: 401 });
}

it("replaces a pending guest read when the quiz renews the session", async () => {
  let finish!: (response: Response) => void;
  progress.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  start
    .mockResolvedValueOnce(unauthorized())
    .mockResolvedValueOnce(unauthorized());
  await open();
  await waitFor(() => expect(progress).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByText("Start quiz"));
  await screen.findByText(/Allow cookies/);
  expect(start).toHaveBeenCalledTimes(2);
  await act(async () => finish(unauthorized()));
  await screen.findByText("120 XP");
  expect(requests.filter((r) => r.url.endsWith("/session"))).toHaveLength(1);
});
it.each(["answer", "retry"])(
  "allows a new start after missing quiz on %s",
  async (action) => {
    const missing = Response.json(
      { detail: "quiz_not_found" },
      { status: 404 },
    );
    if (action === "retry") {
      start.mockResolvedValueOnce(Response.json(failed));
      retry.mockReturnValueOnce(missing);
    } else submit.mockResolvedValueOnce(missing);
    await open();
    fireEvent.click(screen.getByText("Start quiz"));
    fireEvent.click(
      await screen.findByText(action === "retry" ? "Try again" : "True"),
    );
    await screen.findByText(/Quiz not found/);
    screen.getByText("Start quiz");
  },
);
it("focuses the saved answer without scrolling or awarding duplicate XP", async () => {
  submit.mockResolvedValueOnce(
    Response.json({ ...answer, already_answered: true, xp_earned: 0 }),
  );
  const focus = vi.spyOn(HTMLElement.prototype, "focus");
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  const choice = await screen.findByText("True");
  choice.focus();
  fireEvent.click(choice);
  const result = await screen.findByText("Correct");
  screen.getByText("+0 XP");
  expect(screen.queryByText(/You earned/)).toBeNull();
  expect(result.closest('[aria-live="polite"]')).toBe(document.activeElement);
  expect(screen.getAllByText("Already answered")).toHaveLength(2);
  expect(document.activeElement).toBe(result.closest('[tabindex="-1"]'));
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  focus.mockRestore();
});
it.each(["a", "old"])(
  "retries a failed attempt from video %s",
  async (video_id) => {
    start
      .mockResolvedValueOnce(Response.json({ ...failed, video_id }))
      .mockResolvedValueOnce(Response.json(fresh));
    retry.mockReturnValueOnce(Response.json({ ...fresh, video_id }));
    await open();
    fireEvent.click(screen.getByText("Start quiz"));
    fireEvent.click(await screen.findByText("Try again"));
    await screen.findByText("True");
    expect(retry).toHaveBeenCalledOnce();
    expect(start).toHaveBeenCalledTimes(video_id === "a" ? 1 : 2);
    expect(screen.queryByText("From a previous video")).toBeNull();
    expect(screen.queryByText("Try again")).toBeNull();
  },
);
it.each(["resume", "conflict"])(
  "refreshes a passed %s once and keeps the result",
  async (mode) => {
    if (mode === "conflict") start.mockResolvedValueOnce(Response.json(failed));
    start.mockResolvedValueOnce(Response.json(passedQuiz));
    lessonRead
      .mockReturnValueOnce(Response.json({ video, skill_status: "open" }))
      .mockReturnValue(
        Response.json({ video, skill_status: "done", skill_name: "Finished" }),
      );
    const client = await open();
    fireEvent.click(screen.getByText("Start quiz"));
    if (mode === "conflict")
      fireEvent.click(await screen.findByText("Try again"));
    await screen.findByText("Finished");
    screen.getByText(/Passed/);
    expect(lessonRead).toHaveBeenCalledTimes(2);
    expect(client.getQueryState(["roadmap", "map"])?.isInvalidated).toBe(true);
  },
);
it("queues the pass refresh until a busy lesson is idle", async () => {
  let finish!: (response: Response) => void;
  suggest.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  submit.mockResolvedValueOnce(Response.json({ ...answer, passed: true }));
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  const choice = await screen.findByText("True");
  fireEvent.click(choice);
  fireEvent.click(screen.getByText("Choose another video"));
  await waitFor(() => expect(suggest).toHaveBeenCalledOnce());
  await screen.findByText(/Passed/);
  await act(async () => finish(Response.json({ videos: [] })));
  await waitFor(() => expect(lessonRead).toHaveBeenCalledTimes(2));
  screen.getByText(/Passed/);
});
it("uses the shared timecode chip and marks answers with text", async () => {
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  const chip = await screen.findByRole("button", { name: "Jump to 00:12" });
  expect(chip.getAttribute("data-slot")).toBe("time-chip");
  const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
  expect(rows).toEqual(["OneYour answer, incorrect", "TwoCorrect answer"]);
  fireEvent.click(screen.getByText("True"));
  await screen.findByText("Your answer, correct");
});
it("links back to the map after a failed quiz and shows the earned XP", async () => {
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  const choice = await screen.findByText("True");
  expect(screen.queryByText("Back to skill map")).toBeNull();
  fireEvent.click(choice);
  const link = await screen.findByText("Back to skill map");
  expect(link.getAttribute("href")).toBe("/goals/map");
  // The first question was answered on an earlier visit, its XP is not known.
  screen.getByText("You earned 10 XP on this visit");
  screen.getByText("Try again");
});
it("adds up the XP of a quiz answered in one go", async () => {
  start.mockResolvedValueOnce(
    Response.json({ ...quiz, questions: [{ ...second, index: 0 }, second] }),
  );
  submit
    .mockResolvedValueOnce(Response.json({ ...answer, quiz_complete: false }))
    .mockResolvedValueOnce(
      Response.json({ ...answer, passed: true, xp_earned: 60 }),
    );
  await open();
  fireEvent.click(screen.getByText("Start quiz"));
  fireEvent.click(await screen.findByRole("button", { name: "True" }));
  await screen.findByText("+10 XP");
  fireEvent.click(screen.getByRole("button", { name: "True" }));
  await screen.findByText("You earned 70 XP");
});
it("keeps the map destination after the inactive roadmap expires", async () => {
  const client = await open();
  submit.mockResolvedValueOnce(Response.json({ ...answer, passed: true }));
  client.removeQueries({ queryKey: ["roadmap"] });
  fireEvent.click(screen.getByText("Start quiz"));
  fireEvent.click(await screen.findByText("True"));
  await screen.findByText(/Passed/);
  await waitFor(() => expect(lessonRead).toHaveBeenCalledTimes(2));
  const links = screen.getAllByRole("link", { name: "Back to skill map" });
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/goals/map",
    "/goals/map",
  ]);
});
it.each([true, false])(
  "says whether a missed question became a review card: %s",
  async (review_card_added) => {
    start.mockResolvedValue(Response.json(quiz));
    submit.mockResolvedValue(
      Response.json({ ...answer, correct: false, review_card_added }),
    );
    await open();
    fireEvent.click(screen.getByText("Start quiz"));
    fireEvent.click(await screen.findByText("True"));
    await screen.findByText("Same value");
    expect(
      !!screen.queryByText(
        "Added to your review cards. It comes back in 12 hours.",
      ),
    ).toBe(review_card_added);
  },
);
