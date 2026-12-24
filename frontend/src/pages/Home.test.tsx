// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { AppRoutes } from "@/app/router";
const call = vi.hoisted(() => vi.fn());
vi.mock("@/api/client", () => ({
  api: { GET: call, POST: call, PUT: call },
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("continues as a guest to /start without any API call", () => {
  vi.stubGlobal("fetch", call);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/"]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  screen.getByRole("heading", { name: "Learn anything, one skill at a time" });
  screen.getByText("No account needed.");
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Continue as guest" }));
  screen.getByRole("heading", { name: "What goal are you working toward?" });
  screen.getByRole("textbox", { name: "Your learning goal" });
  expect(call).not.toHaveBeenCalled();
});
it("offers a way back in without asking the server for anything", () => {
  vi.stubGlobal("fetch", call);
  render(
    <MemoryRouter>
      <AppRoutes />
    </MemoryRouter>,
  );
  expect(
    screen
      .getByRole("link", { name: "Continue learning" })
      .getAttribute("href"),
  ).toBe("/today");
  expect(call).not.toHaveBeenCalled();
});
