// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  history.replaceState(null, "", "/");
});
it("creates a session after 401, retries the goal and opens its skill map", async () => {
  vi.stubEnv("VITE_API_URL", "");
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
  const goal = "Computer Vision Engineer";
  const id = "e3481d32-ef94-48de-9339-91303a84dd7d";
  const skills = ["Vectors", "Matrices", "Pixels", "Filters", "Edges"].map(
    (name, i) => ({
      name,
      id: String(i),
      description: name,
      requires: i ? ["0"] : [],
      status: i === 1 ? "done" : i ? "locked" : "open",
    }),
  );
  const calls: string[] = [];
  const bodies: unknown[] = [];
  vi.stubGlobal("fetch", async (input: Request | string) => {
    if (input === "/api/ready") return Response.json({ status: "ok" });
    if (typeof input === "string") throw new Error(input);
    calls.push(input.method + " " + new URL(input.url).pathname);
    if (input.url.includes("/me/progress"))
      return bodies.length === 0
        ? Response.json({ detail: "session_required" }, { status: 401 })
        : Response.json({
            level: 1,
            xp: 0,
            xp_into_level: 0,
            xp_for_next_level: 100,
            streak_days: 0,
          });
    if (input.method === "GET") return Response.json({ goal, skills });
    if (input.url.endsWith("/session"))
      return new Response(null, { status: 204 });
    bodies.push(await input.json());
    return bodies.length === 1
      ? Response.json({ detail: "session_required" }, { status: 401 })
      : Response.json({ goal_id: id }, { status: 201 });
  });
  history.replaceState(null, "", "/");
  const { App } = await import("./App");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Continue as guest" }));
  expect(location.pathname).toBe("/start");
  expect(calls).toEqual([]);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: goal } });
  fireEvent.click(screen.getByRole("button", { name: "Skip the test" }));
  fireEvent.click(screen.getByRole("button", { name: "Create my skill map" }));
  await screen.findByRole(
    "button",
    { name: "Vectors, open" },
    { timeout: 3000 },
  );
  expect(location.pathname).toBe("/goals/" + id);
  await screen.findByText("Level 1");
  expect(calls.filter((call) => call === "GET /api/me/progress")).toHaveLength(
    1,
  );
  expect(calls.filter((call) => call !== "GET /api/me/progress")).toEqual([
    "POST /api/goals",
    "POST /api/session",
    "POST /api/goals",
    "GET /api/goals/" + id + "/roadmap",
  ]);
  expect(bodies).toEqual(Array(2).fill({ text: goal, level: "beginner" }));
  for (const skill of skills) {
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp("^" + skill.name) }),
    );
    screen.getByRole("heading", { level: 2, name: skill.name });
    const lesson = screen.queryByRole("link", { name: "Open lesson" });
    expect(lesson?.getAttribute("href")).toBe(
      skill.status === "locked" ? undefined : "/skills/" + skill.id,
    );
  }
});
