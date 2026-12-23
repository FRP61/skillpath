// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ProgressHeader } from "./ProgressHeader";
const get = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({ api: { GET: get } }));
afterEach(cleanup);
it("keeps the logo link when there is no progress to show", async () => {
  get.mockResolvedValue({ response: new Response(null, { status: 401 }) });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ProgressHeader />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(
    screen.getByRole("link", { name: "SkillPath" }).getAttribute("href"),
  ).toBe("/start");
  expect(screen.queryByRole("progressbar")).toBeNull();
});
it("shows an empty bar when the level has no XP range", async () => {
  get.mockResolvedValue({
    response: new Response(),
    data: {
      level: 1,
      xp: 0,
      xp_into_level: 0,
      xp_for_next_level: 0,
      streak_days: 0,
    },
  });
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ProgressHeader />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const bar = await screen.findByRole("progressbar");
  expect(bar.getAttribute("aria-valuenow")).toBe("0");
  expect(container.innerHTML).not.toContain("NaN");
});
