// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GoalPage } from "@/pages/GoalPage";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/client", () => ({ api: { GET: get, POST: post } }));
// The map itself is tested elsewhere; the narrow list needs no canvas.
vi.mock("@/lib/useMediaQuery", () => ({ useMediaQuery: () => true }));

const oldId = "e3481d32-ef94-48de-9339-91303a84dd7d";
const newId = "e3481d32-ef94-48de-9339-91303a84dd7e";
const question = { prompt: "What is ISO?", options: ["Light", "Sound"] };
const test = {
  response: new Response(),
  data: { test_id: "t1", questions: [question] },
};
const result = (level: string, current_level: string | null) => ({
  response: new Response(),
  data: { correct: 1, total: 1, level, current_level },
});
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) =>
  screen.findByRole("heading", { level: 1, name });

async function focused(name: string) {
  const target = await heading(name);
  expect(document.activeElement).toBe(target);
}

beforeEach(() => {
  get.mockImplementation(async (_, { params }) => ({
    response: new Response(),
    data: {
      goal_id: params.path.goal_id,
      goal: params.path.goal_id === oldId ? "Photography" : "New photography",
      skills: [
        {
          id: "1",
          name: "Exposure",
          description: "",
          status: "open",
          requires: [],
          practice_done: false,
        },
      ],
    },
  }));
});
afterEach(() => {
  cleanup();
  get.mockReset();
  post.mockReset();
});

function Other() {
  const navigate = useNavigate();
  return (
    <button onClick={() => void navigate("/goals/" + newId)}>Other</button>
  );
}
async function openMap() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/goals/" + oldId]}>
        <Other />
        <Routes>
          <Route path="/goals/:id" element={<GoalPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await heading("Photography");
  expect(post).not.toHaveBeenCalled();
}
async function take(answer: unknown) {
  post.mockResolvedValueOnce(test).mockResolvedValueOnce(answer);
  await openMap();
  click("Retake level test");
  await heading("What is ISO?");
  expect(post.mock.calls[0]).toEqual([
    "/level-tests",
    expect.objectContaining({ body: { text: "Photography" } }),
  ]);
  fireEvent.click(screen.getByRole("radio", { name: "Light" }));
  click("Finish the test");
  await heading("1 of 1 correct");
}

it("offers a new map when the level changed and opens it", async () => {
  await take(result("some", "beginner"));
  screen.getByText(/job posting/);
  screen.getByText(/XP stay/);
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: "Some experience" })
      .checked,
  ).toBe(true);
  post.mockResolvedValueOnce({
    response: new Response(null, { status: 201 }),
    data: { goal_id: newId },
  });
  click("Create a new map");
  await heading("New photography");
  expect(post).toHaveBeenLastCalledWith(
    "/goals",
    expect.objectContaining({ body: { text: "Photography", level: "some" } }),
  );
  screen.getByRole("button", { name: "Retake level test" });
});

it("says the level fits when it did not change and returns to the map", async () => {
  await take(result("beginner", "beginner"));
  screen.getByText(/already matches/);
  expect(screen.queryByRole("button", { name: "Create a new map" })).toBeNull();
  click("Back to map");
  await focused("Photography");
  expect(post).toHaveBeenCalledTimes(2);
});

it("returns to the map from a failed test", async () => {
  post.mockResolvedValue({
    response: new Response(null, {
      status: 503,
      headers: { "Retry-After": "120" },
    }),
    error: { detail: "ai_unavailable" },
  });
  await openMap();
  click("Retake level test");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "in 2 minutes",
  );
  click("Back to map");
  await heading("Photography");
});

it("does not carry a waiting test over to another map", async () => {
  let finish!: (value: unknown) => void;
  post.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
  await openMap();
  click("Retake level test");
  click("Other");
  await heading("New photography");
  await act(async () => finish(test));
  await heading("New photography");
  screen.getByRole("button", { name: "Retake level test" });
});
