// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "@/app/App";

const api = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/api/client", () => ({ api }));

const skill = {
  name: "Vectors",
  passed_on: "2026-12-20" as string | null,
  quiz_correct: 4 as number | null,
  quiz_total: 5 as number | null,
  practice_passed: false,
};
const passport = {
  name: "Ann",
  level: 3,
  xp: 1240,
  goals: [{ goal: "Computer Vision Engineer", skills: [skill] }],
};
const ok = (change = {}) => ({
  response: new Response(),
  data: { ...passport, ...change },
});
const fail = (status: number) => ({
  response: new Response(null, { status }),
  error: { detail: "" },
});
function open() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/p/secret-token"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const heading = (name: string) => screen.findByRole("heading", { name });
const robots = () => document.head.querySelector('meta[name="robots"]');

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async () => new Response()),
  );
});
afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("shows the proven skills with one public request and no session", async () => {
  api.GET.mockResolvedValue(ok());
  open();
  await heading("Ann");
  screen.getByText("Level 3");
  screen.getByText("1,240 XP");
  screen.getByText("1 skill proved");
  await heading("Computer Vision Engineer");
  await heading("Vectors");
  screen.getByText("Quiz 4 of 5");
  expect(screen.queryByText("Practice passed")).toBeNull();
  // Not even the progress header, which reads the visitor's own data.
  expect(api.GET).toHaveBeenCalledExactlyOnceWith(
    "/passports/{token}",
    expect.objectContaining({
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      params: { path: { token: "secret-token" } },
    }),
  );
  expect(api.POST).not.toHaveBeenCalled();
});

it("stores the token nowhere and keeps it out of the page and its title", async () => {
  const store = vi.spyOn(Storage.prototype, "setItem");
  api.GET.mockResolvedValue(ok());
  open();
  await heading("Ann");
  expect(store).not.toHaveBeenCalled();
  expect(document.cookie).toBe("");
  expect(document.title).toBe("Skill passport · SkillPath");
  expect(document.documentElement.outerHTML).not.toContain("secret-token");
  store.mockRestore();
});

it("asks search engines to skip the page, and only this page", () => {
  api.GET.mockReturnValue(new Promise(() => {}));
  const { unmount } = open();
  expect(robots()?.getAttribute("content")).toBe("noindex");
  unmount();
  expect(robots()).toBeNull();
});

it("leaves with a full page load, so the app gets its own referrer policy", async () => {
  api.GET.mockResolvedValue(ok());
  open();
  await heading("Ann");
  for (const [name, href] of [
    ["SkillPath", "/"],
    ["Set your own goal", "/start"],
  ] as const) {
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("rel")).toBe("noreferrer");
    expect(link.getAttribute("href")).toBe(href);
    let handled = true;
    // React Router calls preventDefault to navigate without a page load.
    window.addEventListener(
      "click",
      (event) => {
        handled = event.defaultPrevented;
        event.preventDefault();
      },
      { once: true },
    );
    fireEvent.click(link);
    expect(handled).toBe(false);
  }
});

it.each(["Pacific/Honolulu", "Pacific/Kiritimati"])(
  "keeps the day of the quiz in %s",
  async (tz) => {
    vi.stubEnv("TZ", tz);
    api.GET.mockResolvedValue(ok());
    open();
    const day = await screen.findByText("20 December 2026");
    expect(day.getAttribute("datetime")).toBe("2026-12-20");
  },
);

it("shows practice alone, and a quiz without a score", async () => {
  const none = { quiz_correct: null, quiz_total: null };
  const skills = [
    { ...skill, ...none, passed_on: null, practice_passed: true },
    { ...skill, ...none, name: "Matrices" },
  ];
  api.GET.mockResolvedValue(ok({ goals: [{ goal: "AI", skills }] }));
  open();
  await screen.findByText("Practice passed");
  screen.getByText("Quiz passed");
  expect(document.querySelectorAll("time")).toHaveLength(1);
  expect(document.body.textContent).not.toMatch(/null|Invalid/);
});

it("prints the name and the goals as text, in their own direction", async () => {
  const name = "<img src=x onerror=alert(1)>";
  const goal = "مهندس <b>AI</b>";
  api.GET.mockResolvedValue(ok({ name, goals: [{ goal, skills: [skill] }] }));
  open();
  expect((await heading(name)).getAttribute("dir")).toBe("auto");
  expect((await heading(goal)).getAttribute("dir")).toBe("auto");
  expect(document.querySelector("img, b")).toBeNull();
});

it("has a neutral title and text for an empty passport without a name", async () => {
  api.GET.mockResolvedValue(ok({ name: null, level: 1, xp: 0, goals: [] }));
  open();
  await heading("No proven skills yet");
  screen.getByRole("heading", { level: 1, name: "Skill passport" });
  screen.getByText("0 XP");
  expect(screen.queryByText(/proved$/)).toBeNull();
});

it.each([404, 422])("explains a dead link (%s) without a retry", async (s) => {
  api.GET.mockResolvedValue(fail(s));
  open();
  await heading("Passport not found");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
});

it("drops the passport when its link is revoked while the page is open", async () => {
  api.GET.mockResolvedValue(ok());
  open();
  await heading("Ann");
  api.GET.mockResolvedValue(fail(404));
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await heading("Passport not found");
  expect(screen.queryByText("Ann")).toBeNull();
});

it("offers a retry after a network error", async () => {
  api.GET.mockRejectedValue(new TypeError("Failed to fetch"));
  open();
  await screen.findByRole("alert");
  api.GET.mockResolvedValue(ok());
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await heading("Ann");
  expect(api.POST).not.toHaveBeenCalled();
});

it("hides stale evidence if the link cannot be revalidated", async () => {
  api.GET.mockResolvedValue(ok());
  open();
  await heading("Ann");
  api.GET.mockResolvedValue(fail(500));
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  await screen.findByRole("alert");
  expect(screen.queryByText("Ann")).toBeNull();
});
