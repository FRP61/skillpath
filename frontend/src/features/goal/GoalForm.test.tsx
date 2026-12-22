// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import { Start } from "@/pages/Start";
import { GoalForm } from "./GoalForm";
const post = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ api: { POST: post } }));
afterEach(() => {
  cleanup();
  post.mockReset();
});
function submit(text: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  const button = screen.getByRole("button");
  fireEvent.click(button);
  return button;
}
it("test_goal_form_blocks_text_shorter_than_3_and_longer_than_200", () => {
  render(<GoalForm onCreated={vi.fn()} />);
  for (const value of [" ab ", "x".repeat(201)]) {
    submit(value);
    expect(screen.getByRole("alert").textContent).toMatch(/3.*200/);
  }
  expect(post).not.toHaveBeenCalled();
});
const success = {
  response: new Response(null, { status: 201 }),
  data: { goal_id: "123" },
};
it("test_goal_form_disables_button_while_request_is_pending", async () => {
  let finish!: (value: typeof success) => void;
  post.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const created = vi.fn();
  render(<GoalForm onCreated={created} />);
  fireEvent.click(screen.getByRole("radio", { name: /some/i }));
  const button = submit(" abc ");
  fireEvent.click(button);
  expect(button.hasAttribute("disabled")).toBe(true);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith("/goals", {
    body: { text: "abc", level: "some" },
  });
  finish(success);
  await waitFor(() => expect(created).toHaveBeenCalledWith("123"));
});
it.each([
  [503, "37 seconds"],
  [429, "37 seconds"],
  [502, "try again"],
  [422, "Check your goal"],
] as const)(
  "shows actionable feedback for %i including Retry-After for 503",
  async (status, message) => {
    post.mockResolvedValue({
      response: new Response(null, {
        status,
        headers: { "Retry-After": "37" },
      }),
      error: {
        detail:
          status === 422
            ? [{ loc: ["body", "text"], msg: "Invalid", type: "value_error" }]
            : "unavailable",
      },
    });
    render(<GoalForm onCreated={vi.fn()} />);
    submit("Learn photography");
    expect((await screen.findByRole("alert")).textContent).toContain(message);
  },
);
it("allows retry after a network error and navigates on success", async () => {
  post.mockRejectedValueOnce(new TypeError()).mockResolvedValue(success);
  render(
    <MemoryRouter initialEntries={["/start"]}>
      <Routes>
        <Route path="/start" element={<Start />} />
        <Route path="/goals/123" element={<p>Destination</p>} />
      </Routes>
    </MemoryRouter>,
  );
  submit("x".repeat(200));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "connection",
  );
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText("Destination");
});
it.each([undefined, "soon"])(
  "uses a generic wait message for Retry-After %s",
  async (delay) => {
    post.mockResolvedValue({
      response: new Response(null, {
        status: 503,
        headers: delay ? { "Retry-After": delay } : {},
      }),
    });
    render(<GoalForm onCreated={vi.fn()} />);
    submit("Learn photography");
    expect((await screen.findByRole("alert")).textContent).toContain(
      "try again later",
    );
  },
);
it("suggests allowing cookies after a second 401", async () => {
  const required = {
    response: new Response(null, { status: 401 }),
    error: { detail: "session_required" },
  };
  post
    .mockResolvedValueOnce(required)
    .mockResolvedValueOnce({ response: new Response() })
    .mockResolvedValue(required);
  render(<GoalForm onCreated={vi.fn()} />);
  submit("Learn photography");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Allow cookies",
  );
  expect(post.mock.calls.map(([path]) => path)).toEqual([
    "/goals",
    "/session",
    "/goals",
  ]);
});
it("sends one request for two submits before re-render", async () => {
  post.mockResolvedValue(success);
  const created = vi.fn();
  render(<GoalForm onCreated={created} />);
  const input = screen.getByRole<HTMLInputElement>("textbox");
  fireEvent.change(input, { target: { value: "Learn photography" } });
  await act(async () => {
    fireEvent.submit(input.form!);
    fireEvent.submit(input.form!);
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(created).toHaveBeenCalledTimes(1);
});
