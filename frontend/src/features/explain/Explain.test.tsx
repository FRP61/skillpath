// @vitest-environment jsdom
import { createRef, useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { Explain } from "./Explain";

const api = vi.hoisted(() => ({ POST: vi.fn() }));
vi.mock("@/api/client", () => ({ api }));

const text = "A vector is a list of numbers that says how far to go each way.";
const reply = {
  verdict: "partly",
  got_right: ["A vector is a list of numbers"],
  gaps: [
    { point: "The angle between vectors", start_seconds: 88 },
    { point: "The length of a vector", start_seconds: null },
  ],
  next_step: "Watch the part about the angle.",
};
const ok = (data: unknown) => ({ response: new Response(), data });
const fail = (status: number, detail: string, wait = "") => ({
  response: new Response(null, { status, headers: { "Retry-After": wait } }),
  error: { detail },
});
const seekTo = vi.fn<(seconds: number) => boolean>();

function Page({ disabled = false }) {
  const [draft, setDraft] = useState("");
  const player = createRef<PlayerHandle>();
  player.current = { seekTo };
  return (
    <Explain
      skillId="s"
      videoId="abcdefghijk"
      player={player}
      disabled={disabled}
      draft={draft}
      onDraft={setDraft}
    />
  );
}
const field = () =>
  screen.getByLabelText<HTMLTextAreaElement>("Your explanation");
const check = (name = "Check my explanation") =>
  fireEvent.click(screen.getByRole("button", { name }));
function write() {
  render(<Page />);
  fireEvent.change(field(), { target: { value: " " + text + " " } });
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("sends the explanation once and shows what is right and what is missing", async () => {
  api.POST.mockResolvedValue(ok(reply));
  seekTo.mockReturnValue(true);
  write();
  expect(api.POST).not.toHaveBeenCalled();
  const button = screen.getByRole("button", { name: "Check my explanation" });
  act(() => {
    button.click();
    button.click();
  });
  const heading = await screen.findByRole("heading", { name: "Partly right" });
  expect(api.POST).toHaveBeenCalledExactlyOnceWith(
    "/skills/{skill_id}/explain",
    expect.objectContaining({
      params: { path: { skill_id: "s" } },
      body: { explanation: text },
    }),
  );
  expect(document.activeElement).toBe(heading);
  screen.getByText("AI review. It can make mistakes.");
  screen.getByText(reply.got_right[0]!);
  screen.getByText(reply.gaps[1]!.point);
  screen.getByText(reply.next_step);
  // Only a gap that the transcript covers has a timecode.
  const chips = screen.getAllByRole("button", { name: /Jump to/ });
  expect(chips).toHaveLength(1);
  fireEvent.click(chips[0]!);
  expect(seekTo).toHaveBeenCalledExactlyOnceWith(88);
  expect(field().value).toContain(text);
});
it("links to YouTube when the player cannot jump", async () => {
  api.POST.mockResolvedValue(ok(reply));
  seekTo.mockReturnValue(false);
  write();
  check();
  fireEvent.click(await screen.findByRole("button", { name: /Jump to 01:28/ }));
  screen.getByRole("link", { name: "Watch on YouTube at 01:28" });
});
it.each([
  ["solid", "Solid"],
  ["off", "Off track"],
])("names the verdict %s and leaves out empty lists", async (verdict, name) => {
  api.POST.mockResolvedValue(
    ok({ ...reply, verdict, got_right: [], gaps: [] }),
  );
  write();
  check();
  await screen.findByRole("heading", { name });
  expect(screen.queryByText("What you got right")).toBeNull();
  expect(screen.queryByText("What is missing")).toBeNull();
});
it.each([
  [429, "rate_limited", "90", /in 2 minutes/, false],
  [502, "ai_invalid_output", "", /Please try again/, true],
  [503, "ai_unavailable", "12", /in 12 seconds/, true],
  [409, "skill_locked", "", /locked/, false],
  [409, "no_video_chosen", "", /Choose a video/, false],
])(
  "keeps the text after %i %s",
  async (status, detail, wait, message, retry) => {
    api.POST.mockResolvedValue(fail(status, detail, wait));
    write();
    check();
    expect((await screen.findByRole("alert")).textContent).toMatch(message);
    expect(field().value).toContain(text);
    expect(!!screen.queryByRole("button", { name: "Try again" })).toBe(retry);
  },
);
it("sends nothing while the lesson is changing its video", () => {
  render(<Page disabled />);
  fireEvent.change(field(), { target: { value: text } });
  check();
  expect(api.POST).not.toHaveBeenCalled();
});
it("drops the old verdict when a new explanation cannot be checked", async () => {
  api.POST.mockResolvedValueOnce(ok(reply)).mockResolvedValueOnce(
    fail(503, "ai_unavailable"),
  );
  write();
  check();
  await screen.findByText(reply.next_step);
  check();
  await screen.findByRole("alert");
  expect(screen.queryByText(reply.next_step)).toBeNull();
});
