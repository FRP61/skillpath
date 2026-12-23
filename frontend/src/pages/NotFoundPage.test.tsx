// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

const call = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({
  api: { GET: call, POST: call, PUT: call },
}));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function open(path: string) {
  // The route list reads import.meta.env.DEV once, on import.
  const { AppRoutes } = await import("@/app/router");
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

it.each(["/nope", "/goals", "/skills/a/b"])(
  "shows a 404 with a way back for %s, without any API call",
  async (path) => {
    await open(path);
    screen.getByRole("heading", { level: 1, name: "Page not found" });
    expect(document.title).toBe("Page not found · SkillPath");
    expect(
      screen.getByRole("link", { name: "Back to start" }).getAttribute("href"),
    ).toBe("/start");
    expect(call).not.toHaveBeenCalled();
  },
);

it("hides the component gallery outside development", async () => {
  vi.stubEnv("DEV", false);
  await open("/dev/ui");
  screen.getByRole("heading", { level: 1, name: "Page not found" });
  expect(screen.queryByText("Component playground")).toBeNull();
});
