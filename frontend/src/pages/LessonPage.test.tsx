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
import { AppRoutes } from "@/app/router";
const api = vi.hoisted(() => ({ GET: vi.fn(), POST: vi.fn(), PUT: vi.fn() }));
vi.mock("@/features/progress/ProgressHeader", () => ({
  ProgressHeader: () => null,
}));
vi.mock("@/api/client", () => ({ api }));
const id = "e3481d32-ef94-48de-9339-91303a84dd7d";
const video = {
  id: "b",
  youtube_id: "abcdefghijk",
  title: "Dot products",
  source_name: "MIT",
  licence: "CC BY-NC-SA 4.0",
  source_url: "https://ocw.mit.edu/",
};
const lesson = { skill_status: "open", skill_name: "Vectors", video };
function ok(data: unknown) {
  return { response: new Response(), data };
}
function fail(detail: string, status = 409, delay = "") {
  return {
    response: new Response(null, { status, headers: { "Retry-After": delay } }),
    error: { detail },
  };
}
function open(skill = id) {
  const client = new QueryClient();
  client.setQueryData(["roadmap", "map-id"], { skills: [{ id }] });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/skills/" + skill]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
async function play(title: string) {
  fireEvent.click(
    await screen.findByRole("button", { name: "Play video: " + title }),
  );
}
it("suggests once after no_video_chosen in StrictMode without starting a session", async () => {
  api.GET.mockResolvedValue(fail("no_video_chosen"));
  api.POST.mockResolvedValue(ok({ videos: [] }));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/skills/" + id]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
    { reactStrictMode: true },
  );
  await screen.findByText("No videos for this skill yet");
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(
    "/skills/{skill_id}/videos/suggest",
    expect.anything(),
  );
});
it("rejects malformed ids locally", () => {
  open("bad");
  expect(screen.getByRole("alert").textContent).toMatch(/not found/i);
  expect(api.GET).not.toHaveBeenCalled();
});
it.each([["retry_not_allowed", /retry/i]])(
  "explains %s",
  async (detail, message) => {
    api.GET.mockResolvedValue(fail(detail));
    open();
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
  },
);
it.each([502, 503])("retries suggestions after %i", async (status) => {
  api.GET.mockResolvedValueOnce(fail("no_video_chosen")).mockResolvedValue(
    ok(lesson),
  );
  api.POST.mockResolvedValueOnce(
    fail(status === 502 ? "ai_invalid_output" : "ai_unavailable", status, "12"),
  ).mockResolvedValue(ok({ chosen_video_id: "b", videos: [video] }));
  open();
  await screen.findByText(status === 503 ? /12 seconds/ : /valid video/);
  fireEvent.click(screen.getByText("Try again"));
  await screen.findByText(video.title);
  expect(api.POST).toHaveBeenCalledTimes(2);
});
it("keeps alternatives after a withdrawn video and saves a double click once", async () => {
  const destroy = vi.fn(),
    Player = vi.fn(
      class {
        destroy = destroy;
      },
    );
  vi.stubGlobal("YT", { Player });
  api.GET.mockResolvedValueOnce(fail("no_video_chosen")).mockResolvedValue(
    ok(lesson),
  );
  api.POST.mockResolvedValue(
    ok({
      chosen_video_id: "b",
      videos: [{ ...video, id: "a", title: "Intro" }, video],
    }),
  );
  api.PUT.mockResolvedValueOnce(fail("video_not_available")).mockResolvedValue(
    ok({ video_id: "b" }),
  );
  const view = open();
  await play(video.title);
  await waitFor(() => expect(Player).toHaveBeenCalledOnce());
  expect(api.GET).toHaveBeenCalledTimes(2);
  expect(api.PUT).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Choose another video"));
  expect(api.POST).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Choose Intro" }));
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /unavailable/i,
  );
  const button = screen.getAllByRole("button", { name: /choose/i }).at(-1)!;
  act(() => {
    button.click();
    button.click();
  });
  await screen.findByText("Choose another video");
  expect(api.PUT).toHaveBeenCalledTimes(2);
  expect(api.GET).toHaveBeenCalledTimes(3);
  expect(api.PUT).toHaveBeenLastCalledWith(
    "/skills/{skill_id}/video",
    expect.objectContaining({ body: { video_id: "b" } }),
  );
  expect(screen.getByText("MIT")).toBeTruthy();
  expect(screen.getByText(/CC BY/)).toBeTruthy();
  view.unmount();
  // The saved video waits behind its own cover, so no second player was made.
  expect(Player).toHaveBeenCalledOnce();
  expect(destroy).toHaveBeenCalledOnce();
});
it("does not start suggestions after leaving", async () => {
  api.GET.mockResolvedValue(fail("no_video_chosen"));
  const view = open();
  view.unmount();
  await act(async () => {});
  expect(api.POST).not.toHaveBeenCalled();
});
it("keeps the original link if the script fails", async () => {
  api.GET.mockResolvedValue(ok(lesson));
  open();
  await play(video.title);
  // The script may be left over from an earlier test, so it can exist before
  // this player has subscribed to it: fail it until the player reacts.
  await waitFor(() => {
    const script = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (script) fireEvent.error(script);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
  expect(
    screen
      .getByRole("link", { name: /watch on youtube/i })
      .getAttribute("href"),
  ).toBe("https://www.youtube.com/watch?v=abcdefghijk");
});

it("blocks a locked 200 lesson and links to the map", async () => {
  api.GET.mockResolvedValue(ok({ ...lesson, skill_status: "locked" }));
  open();
  await screen.findByText("Finish the earlier skills first");
  expect(screen.getByRole("link", { name: /map/i }).getAttribute("href")).toBe(
    "/goals/map-id",
  );
  expect(screen.queryByRole("button")).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
  expect(api.PUT).not.toHaveBeenCalled();
});
it("removes the previous player and tutor after saving even if reload fails", async () => {
  const created = vi.fn();
  const destroy = vi.fn();
  vi.stubGlobal("YT", {
    Player: class {
      constructor() {
        created();
      }
      destroy = destroy;
    },
  });
  const next = {
    ...video,
    id: "c",
    title: "New video",
    youtube_id: "ABCDEFGHIJK",
  };
  api.GET.mockResolvedValueOnce(ok(lesson))
    .mockResolvedValueOnce(ok(lesson))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(ok({ ...lesson, video: next }));
  api.POST.mockResolvedValue(ok({ videos: [next] }));
  api.PUT.mockResolvedValue(ok({ video_id: next.id }));
  open();
  await play(video.title);
  // The player is built after the script promise resolves; only a built one can be destroyed.
  await waitFor(() => expect(created).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByText("Choose another video"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Choose New video" }),
  );
  await screen.findByText(/connection/);
  expect(screen.queryByRole("textbox")).toBeNull();
  // The effect cleanup runs after the commit that already shows the error.
  await waitFor(() => expect(destroy).toHaveBeenCalledOnce());
  expect(screen.queryByText(video.title)).toBeNull();
  fireEvent.click(screen.getByText("Try again"));
  await screen.findByLabelText("Your question");
  expect(screen.getByText(next.title)).toBeTruthy();
  expect(api.PUT).toHaveBeenCalledOnce();
});
it("handles missing lessons", async () => {
  api.GET.mockResolvedValue(fail("skill_not_found", 404));
  open();
  await screen.findByRole("heading", { level: 1, name: "Skill not found" });
  expect(screen.queryByText("Try again")).toBeNull();
  expect(api.POST).not.toHaveBeenCalled();
});
it.each(["empty", "no_videos_available", "skill_locked"])(
  "handles permanent suggestion result %s",
  async (code) => {
    api.GET.mockResolvedValue(fail("no_video_chosen"));
    api.POST.mockResolvedValue(
      code === "empty" ? ok({ videos: [] }) : fail(code),
    );
    open();
    await screen.findByText(
      code === "skill_locked" ? /locked/i : "No videos for this skill yet",
    );
    expect(screen.queryByText("Try again")).toBeNull();
    // No videos is an empty state, not a failure.
    expect(!!screen.queryByRole("alert")).toBe(code === "skill_locked");
  },
);
it("rejects malformed video ids before embedding or linking", async () => {
  const Player = vi.fn();
  vi.stubGlobal("YT", { Player });
  api.GET.mockResolvedValue(
    ok({ ...lesson, video: { ...video, youtube_id: "abc?1234567" } }),
  );
  open();
  await screen.findByText("This video can't be played");
  expect(screen.queryByText("Watch on YouTube")).toBeNull();
  expect(Player).not.toHaveBeenCalled();
  expect(screen.getByText("Choose another video")).toBeTruthy();
});
it.each([
  [id, "Back to skill map", "/goals/map-id"],
  [id.replace("e", "f"), "Back to start", "/start"],
])("links %s back with %s", async (skill, name, href) => {
  api.GET.mockResolvedValue(ok(lesson));
  open(skill);
  await screen.findByRole("heading", { level: 1, name: "Vectors" });
  expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
});
it("moves focus to the video list when it opens", async () => {
  api.GET.mockResolvedValue(ok(lesson));
  api.POST.mockResolvedValue(ok({ videos: [video] }));
  open();
  fireEvent.click(await screen.findByText("Choose another video"));
  const heading = await screen.findByRole("heading", {
    name: "Choose a video",
  });
  expect(document.activeElement).toBe(heading);
});
it("puts the explanation under the video and keeps its text for another video", async () => {
  const next = { ...video, id: "c", title: "New video" };
  api.GET.mockResolvedValueOnce(ok(lesson))
    .mockResolvedValueOnce(ok(lesson))
    .mockResolvedValue(ok({ ...lesson, video: next }));
  api.POST.mockResolvedValue(ok({ videos: [next] }));
  api.PUT.mockResolvedValue(ok({ video_id: next.id }));
  open();
  const field =
    await screen.findByLabelText<HTMLTextAreaElement>("Your explanation");
  // The same column as the player, so timecodes are next to it.
  expect(
    screen
      .getByRole("heading", { name: video.title })
      .closest("div")!
      .contains(field),
  ).toBe(true);
  fireEvent.change(field, { target: { value: "My words" } });
  fireEvent.click(screen.getByText("Choose another video"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Choose New video" }),
  );
  await screen.findByRole("heading", { name: next.title });
  expect(
    screen.getByLabelText<HTMLTextAreaElement>("Your explanation").value,
  ).toBe("My words");
});
it("says on the lesson when the video does not teach the skill", async () => {
  const reason = "No lecture in our courses teaches this skill well.";
  api.GET.mockResolvedValue(ok({ ...lesson, video: { ...video, reason } }));
  open();
  await screen.findByText(reason);
});
