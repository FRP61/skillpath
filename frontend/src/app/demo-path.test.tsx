// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";

type Schema = components["schemas"];
type Skill = Schema["RoadmapSkillDTO"];

const goalId = "e3481d32-ef94-48de-9339-91303a84dd7d";
const vectorsId = "0b0f7a52-3c51-4a39-8b51-5a1a6d1f0c01";
const filtersId = "0b0f7a52-3c51-4a39-8b51-5a1a6d1f0c02";
const videoId = "5d0c2f0e-7a43-4c7e-9d0a-2f8f4c1f0a03";
const goal = "Computer Vision Engineer";
const testId = "5d0c2f0e-7a43-4c7e-9d0a-2f8f4c1f0a04";
const homeworkId = "5d0c2f0e-7a43-4c7e-9d0a-2f8f4c1f0a05";
const cardId = "5d0c2f0e-7a43-4c7e-9d0a-2f8f4c1f0a06";
const quote = "A vector is an ordered list of numbers.";

/** A small backend in memory: passing the quiz finishes Vectors and opens Filters. */
function createServer() {
  const calls: string[] = [];
  const bodies: Record<string, unknown> = {};
  const unexpected: string[] = [];
  let session = false;
  let passed = false;
  let practised = false;
  let deck = false;
  let reviewed = false;

  const skill = (
    id: string,
    name: string,
    status: Skill["status"],
    requires: string[] = [],
  ): Skill => ({
    id,
    name,
    status,
    requires,
    description: "About " + name,
    practice_done: practised && id === vectorsId,
  });

  const card = {
    id: cardId,
    front: "What is a vector?",
    back: "An ordered list of numbers",
  };
  const dueCards = () => (deck && !reviewed ? 1 : 0);
  const progress = () =>
    routes["GET /me/progress"]!() as Schema["ProgressResponse"];

  const routes: Record<string, () => unknown> = {
    [`POST /skills/${vectorsId}/cards`]: () => {
      deck = true;
      return {
        skill_id: vectorsId,
        cards: [card],
      } satisfies Schema["DeckResponse"];
    },
    "GET /review/today": () =>
      ({
        cards: dueCards() ? [{ ...card, skill_name: "Vectors" }] : [],
        due_count: dueCards(),
      }) satisfies Schema["ReviewQueue"],
    [`POST /review/${cardId}`]: () => {
      reviewed = true;
      return {
        box: 1,
        due_at: "2026-12-27T10:00:00Z",
      } satisfies Schema["ReviewResult"];
    },
    "GET /me/today": () =>
      ({
        progress: progress(),
        due_cards: dueCards(),
        next_skill: {
          id: passed ? filtersId : vectorsId,
          name: passed ? "Filters" : "Vectors",
          goal_id: goalId,
          goal,
        },
      }) satisfies Schema["TodayResponse"],
    "POST /level-tests": () =>
      ({
        test_id: testId,
        questions: Array.from({ length: 8 }, (_, i) => ({
          prompt: "Level question " + (i + 1),
          options: ["Yes", "No"],
        })),
      }) satisfies Schema["LevelTestView"],
    [`POST /level-tests/${testId}/submit`]: () =>
      ({
        correct: 6,
        total: 8,
        level: "some",
        current_level: null,
      }) satisfies Schema["LevelTestResult"],
    "POST /goals": () => ({ goal_id: goalId }) satisfies Schema["GoalCreated"],
    "GET /me/progress": () =>
      ({
        level: 1,
        xp: (passed ? 60 : 0) + (practised ? 30 : 0),
        xp_into_level: (passed ? 60 : 0) + (practised ? 30 : 0),
        xp_for_next_level: 100 - (passed ? 60 : 0) - (practised ? 30 : 0),
        streak_days: passed ? 1 : 0,
      }) satisfies Schema["ProgressResponse"],
    [`GET /goals/${goalId}/roadmap`]: () =>
      ({
        goal,
        goal_id: goalId,
        skills: [
          skill(vectorsId, "Vectors", passed ? "done" : "open"),
          skill(filtersId, "Filters", passed ? "open" : "locked", [vectorsId]),
        ],
      }) satisfies Schema["RoadmapResponse"],
    [`GET /skills/${vectorsId}/lesson`]: () =>
      ({
        chosen_by: "ai",
        skill_id: vectorsId,
        skill_name: "Vectors",
        skill_description: "About Vectors",
        skill_status: passed ? "done" : "open",
        video: {
          id: videoId,
          youtube_id: "abcdefghijk",
          title: "Vectors in one lecture",
          source_name: "MIT OpenCourseWare",
          source_url: "https://ocw.mit.edu/",
          licence: "CC BY-NC-SA 4.0",
          reason: "",
          duration_seconds: 3600,
          has_transcript: true,
        },
      }) satisfies Schema["LessonResponse"],
    [`POST /skills/${vectorsId}/tutor`]: () =>
      ({
        answer: "It is a list of numbers [1].",
        from_source: true,
        citations: [{ number: 1, start_seconds: 88, end_seconds: 95, quote }],
      }) satisfies Schema["TutorResponse"],
    [`POST /skills/${vectorsId}/quiz`]: () =>
      ({
        quiz_id: "quiz-1",
        skill_id: vectorsId,
        video_id: videoId,
        questions: [
          {
            index: 0,
            type: "choice",
            prompt: "What is a vector?",
            options: ["A list of numbers", "A picture"],
            answered: false,
          },
        ],
      }) satisfies Schema["QuizResponse"],
    "POST /quizzes/quiz-1/answer": () => {
      passed = true;
      return {
        already_answered: false,
        correct: true,
        correct_index: 0,
        explanation: "The lecture defines it this way.",
        passed: true,
        quiz_complete: true,
        start_seconds: 88,
        unlocked_skill_ids: [filtersId],
        xp_earned: 60,
        review_card_added: false,
      } satisfies Schema["AnswerResponse"];
    },
    [`POST /skills/${vectorsId}/explain`]: () =>
      ({
        verdict: "partly",
        got_right: ["It is a list"],
        gaps: [{ point: "What the numbers mean", start_seconds: 120 }],
        next_step: "Watch that minute again.",
      }) satisfies Schema["ExplainResponse"],
    [`POST /skills/${vectorsId}/homework`]: () =>
      ({
        id: homeworkId,
        skill_id: vectorsId,
        title: "Compare two songs",
        task: "Describe two songs as vectors.",
        steps: ["Pick two songs", "Write the numbers"],
        criteria: ["Uses two vectors", "Explains the numbers"],
        minutes: 15,
        hint: "Start with tempo.",
        practice_done: practised,
        attempts: 0,
      }) satisfies Schema["HomeworkView"],
    [`POST /homework/${homeworkId}/submit`]: () => {
      practised = true;
      return {
        passed: true,
        criteria: ["Uses two vectors", "Explains the numbers"].map(
          (criterion) => ({ criterion, met: true, comment: "Clear." }),
        ),
        summary: "Both songs are described well.",
        next_step: "Try three songs.",
        xp_earned: 30,
      } satisfies Schema["ReviewResponse"];
    },
  };

  async function fetch(input: Request | string) {
    if (input === "/api/ready") return Response.json({ status: "ok" });
    const request = input as Request;
    const path = new URL(request.url).pathname.replace(/^\/api/, "");
    const call = request.method + " " + path;
    calls.push(call);
    if (call === "POST /session") {
      session = true;
      return new Response(null, { status: 204 });
    }
    const route = routes[call];
    if (!route) {
      // The app would only show an error text, so the test checks this list.
      unexpected.push(call);
      return Response.json({ detail: "unexpected" }, { status: 500 });
    }
    if (!session)
      return Response.json({ detail: "session_required" }, { status: 401 });
    if (request.method === "POST")
      bodies[call] = await request.json().catch(() => undefined);
    return Response.json(route());
  }
  return { fetch, calls, bodies, unexpected };
}

// The API client keeps the fetch of its first import, so that fetch finds the server here.
let server: ReturnType<typeof createServer>;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  history.replaceState(null, "", "/");
});

/** Opens the entry screen of the real app on top of the server above. */
async function openApp() {
  server = createServer();
  const seekTo = vi.fn();
  vi.stubEnv("VITE_API_URL", "");
  vi.stubGlobal("fetch", (input: Request | string) => server.fetch(input));
  // Node's Request does not accept the relative URLs a browser does.
  vi.stubGlobal(
    "Request",
    class extends Request {
      constructor(input: string, init?: RequestInit) {
        super(new URL(input, location.origin), init);
      }
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const playerReady = vi.fn();
  vi.stubGlobal("YT", {
    Player: class {
      seekTo = seekTo;
      playVideo() {}
      destroy() {}
      constructor(_: unknown, options: { events: { onReady(): void } }) {
        // YouTube calls back later, once the constructor has returned.
        queueMicrotask(() => {
          options.events.onReady();
          playerReady();
        });
      }
    },
  });
  // The API client keeps the fetch it sees on import, so import after the stubs.
  // The lazy map is loaded here too: a slow first import is not what we test.
  const { App } = await import("./App");
  await import("@/features/roadmap/SkillMap");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  return { seekTo, playerReady };
}

it("walks the demo path from the entry screen to a passed quiz and back to the map", async () => {
  const { seekTo, playerReady } = await openApp();

  // Entry: no API call before the first goal.
  expect(document.title).toBe("SkillPath");
  fireEvent.click(screen.getByRole("link", { name: "Continue as guest" }));
  expect(location.pathname).toBe("/start");
  expect(server.calls).toEqual([]);

  // Goal: the session is created on the way.
  fireEvent.change(screen.getByLabelText("Your learning goal"), {
    target: { value: goal },
  });
  fireEvent.click(screen.getByRole("button", { name: "Skip the test" }));
  expect(server.calls).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Create my skill map" }));

  // Map.
  await screen.findByRole("heading", { level: 1, name: goal });
  expect(location.pathname).toBe("/goals/" + goalId);
  expect(server.calls.slice(0, 3)).toEqual([
    "POST /goals",
    "POST /session",
    "POST /goals",
  ]);
  expect(server.bodies["POST /goals"]).toEqual({
    text: goal,
    level: "beginner",
  });
  screen.getByText("0 of 2 skills completed");
  await screen.findByRole("button", { name: "Vectors, open", pressed: true });
  screen.getByRole("button", { name: "Filters, locked" });
  fireEvent.click(screen.getByRole("link", { name: "Open lesson" }));

  // Lesson.
  await screen.findByRole("heading", { level: 1, name: "Vectors" });
  expect(location.pathname).toBe("/skills/" + vectorsId);
  await waitFor(() => expect(document.title).toBe("Vectors · SkillPath"));
  screen.getByText("CC BY-NC-SA 4.0");
  // The player loads only when the student asks for the video.
  expect(playerReady).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Play video: Vectors in one lecture" }),
  );
  await waitFor(() => expect(playerReady).toHaveBeenCalled());

  // Tutor: the timecode plays the cited second.
  fireEvent.change(screen.getByLabelText("Your question"), {
    target: { value: "What is a vector?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Ask" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Jump to 01:28: " + quote }),
  );
  expect(seekTo).toHaveBeenCalledExactlyOnceWith(88, true);
  expect(server.bodies[`POST /skills/${vectorsId}/tutor`]).toMatchObject({
    question: "What is a vector?",
  });

  // Explain it back: the gap leads to its second of the video.
  const explanation = "A vector is a list of numbers, for example a position.";
  fireEvent.change(screen.getByLabelText("Your explanation"), {
    target: { value: explanation },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check my explanation" }));
  await screen.findByRole("heading", { name: "Partly right" });
  fireEvent.click(screen.getByRole("button", { name: /^Jump to 02:00/ }));
  expect(seekTo).toHaveBeenLastCalledWith(120, true);
  expect(server.bodies[`POST /skills/${vectorsId}/explain`]).toEqual({
    explanation,
  });

  // Quiz.
  fireEvent.click(screen.getByRole("button", { name: "Start quiz" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "A list of numbers" }),
  );
  const result = await screen.findByRole("heading", {
    name: "Passed · 1 of 1 correct",
  });
  screen.getByText("You earned 60 XP");
  expect(server.bodies["POST /quizzes/quiz-1/answer"]).toEqual({
    question_index: 0,
    choice_index: 0,
  });

  // Practice: a passed task adds XP to the header.
  fireEvent.click(screen.getByRole("button", { name: "Get a practice task" }));
  await screen.findByRole("heading", { name: "Compare two songs" });
  const work = "Song one is (120, 0.8) and song two is (90, 0.3).";
  fireEvent.change(screen.getByLabelText("Your answer"), {
    target: { value: work },
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
  await screen.findByRole("heading", { name: "Passed · 2 of 2 criteria met" });
  await screen.findByText("90 XP");
  expect(server.bodies[`POST /homework/${homeworkId}/submit`]).toEqual({
    kind: "text",
    content: work,
  });

  // Flashcards: new cards are due at once.
  fireEvent.click(screen.getByRole("button", { name: "Make flashcards" }));
  await screen.findByRole("heading", { name: "1 card ready" });

  // Back to the map: the skill is done and the next one is open.
  fireEvent.click(
    within(result.closest("section")!).getByRole("link", {
      name: "Back to skill map",
    }),
  );
  await screen.findByText("1 of 2 skills completed");
  expect(location.pathname).toBe("/goals/" + goalId);
  await screen.findByRole("button", {
    name: "Vectors, completed, practice passed",
  });
  await screen.findByRole("button", { name: "Filters, open", pressed: true });
  await screen.findByText("90 XP");
  await waitFor(() => expect(document.title).toBe(goal + " · SkillPath"));

  // Coming back: Today counts the new card and knows the next skill.
  fireEvent.click(screen.getByRole("link", { name: "SkillPath" }));
  await screen.findByRole("heading", { name: "1 card to review" });
  expect(location.pathname).toBe("/today");
  await waitFor(() => expect(document.title).toBe("Today · SkillPath"));
  screen.getByRole("heading", { name: "Filters" });
  expect(
    screen.getByRole("link", { name: "Open lesson" }).getAttribute("href"),
  ).toBe("/skills/" + filtersId);

  // Review: the answered card is gone from Today.
  fireEvent.click(screen.getByRole("link", { name: "Review cards" }));
  await screen.findByRole("heading", { name: "What is a vector?" });
  expect(location.pathname).toBe("/review");
  fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
  screen.getByText("An ordered list of numbers");
  fireEvent.click(screen.getByRole("button", { name: "I knew it" }));
  await screen.findByRole("heading", { name: "Round finished" });
  expect(server.bodies[`POST /review/${cardId}`]).toEqual({ known: true });
  fireEvent.click(screen.getByRole("link", { name: "Back to today" }));
  await screen.findByRole("heading", { name: "No cards to review right now" });
  fireEvent.click(screen.getByRole("link", { name: "Skill map" }));
  await screen.findByText("1 of 2 skills completed");
  expect(server.unexpected).toEqual([]);
  expect(server.calls.filter((call) => call.startsWith("POST "))).toEqual([
    "POST /goals",
    "POST /session",
    "POST /goals",
    `POST /skills/${vectorsId}/tutor`,
    `POST /skills/${vectorsId}/explain`,
    `POST /skills/${vectorsId}/quiz`,
    "POST /quizzes/quiz-1/answer",
    `POST /skills/${vectorsId}/homework`,
    `POST /homework/${homeworkId}/submit`,
    `POST /skills/${vectorsId}/cards`,
    `POST /review/${cardId}`,
  ]);
}, 60_000);

it("takes a new visitor through the level test to the map with one session", async () => {
  await openApp();
  fireEvent.click(screen.getByRole("link", { name: "Continue as guest" }));
  fireEvent.change(screen.getByLabelText("Your learning goal"), {
    target: { value: goal },
  });
  expect(server.calls).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Take the level test" }));
  for (let n = 1; n <= 8; n++) {
    await screen.findByRole("heading", { name: "Level question " + n });
    fireEvent.click(screen.getByRole("radio", { name: n % 2 ? "Yes" : "No" }));
    fireEvent.click(
      screen.getByRole("button", { name: n < 8 ? "Next" : "Finish the test" }),
    );
  }
  await screen.findByRole("heading", { name: "6 of 8 correct" });
  fireEvent.click(screen.getByRole("button", { name: "Create my skill map" }));
  await screen.findByRole("heading", { level: 1, name: goal });
  expect(location.pathname).toBe("/goals/" + goalId);
  screen.getByRole("button", { name: "Retake level test" });

  expect(server.bodies["POST /level-tests"]).toEqual({ text: goal });
  expect(server.bodies[`POST /level-tests/${testId}/submit`]).toEqual({
    answers: [0, 1, 0, 1, 0, 1, 0, 1],
  });
  expect(server.bodies["POST /goals"]).toEqual({ text: goal, level: "some" });
  expect(server.unexpected).toEqual([]);
  expect(server.calls.filter((call) => call.startsWith("POST "))).toEqual([
    "POST /level-tests",
    "POST /session",
    "POST /level-tests",
    `POST /level-tests/${testId}/submit`,
    "POST /goals",
  ]);
}, 60_000);

it("sends a visitor without a session from Today and Review to the goal, without starting one", async () => {
  await openApp();
  fireEvent.click(screen.getByRole("link", { name: "Continue learning" }));
  await screen.findByRole("heading", { name: "Nothing here yet" });
  expect(location.pathname).toBe("/today");
  expect(server.calls).toContain("GET /me/today");

  cleanup();
  history.replaceState(null, "", "/review");
  await openApp();
  fireEvent.click(await screen.findByRole("link", { name: "Set a goal" }));
  expect(location.pathname).toBe("/start");
  expect(server.calls).toContain("GET /review/today");
  expect(server.calls.filter((call) => call.startsWith("POST "))).toEqual([]);
}, 60_000);
