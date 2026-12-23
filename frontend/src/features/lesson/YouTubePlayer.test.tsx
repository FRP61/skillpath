// @vitest-environment jsdom
import { createRef, StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { YouTubePlayer, type PlayerHandle } from "./YouTubePlayer";

type Options = { events: { onReady(): void; onError(): void } };
const script = 'script[src="https://www.youtube.com/iframe_api"]';
const play = (title = "Vectors") =>
  screen.getByRole("button", { name: "Play video: " + title });

function stubPlayer() {
  const destroy = vi.fn();
  const seekTo = vi.fn();
  const playVideo = vi.fn();
  const Player = vi.fn(
    class {
      seekTo = seekTo;
      playVideo = playVideo;
      destroy = destroy;
    },
  );
  vi.stubGlobal("YT", { Player });
  const options = () =>
    (Player.mock.calls[0] as unknown as [HTMLElement, Options])[1];
  return { Player, seekTo, playVideo, options, destroy };
}
function show() {
  const ref = createRef<PlayerHandle>();
  render(<YouTubePlayer videoId="abcdefghijk" title="Vectors" ref={ref} />);
  return ref;
}
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("asks YouTube for nothing until Play, then shares one script", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("RU-RU");
  render(
    <>
      <YouTubePlayer videoId="a" title="First" />
      <YouTubePlayer videoId="b" title="Second" />
    </>,
  );
  await act(async () => {});
  expect(document.querySelector("script, iframe, img")).toBeNull();
  fireEvent.click(play("First"));
  await act(async () => {
    fireEvent.error(document.querySelector(script)!);
  });
  screen.getByRole("alert");
  expect(document.querySelector(script)).toBeNull();
  cleanup();
  const view = render(
    <StrictMode>
      <YouTubePlayer key="old" videoId="old" title="Old" />
    </StrictMode>,
  );
  fireEvent.click(play("Old"));
  view.rerender(
    <StrictMode>
      <YouTubePlayer key="a" videoId="a" title="First" />
      <YouTubePlayer key="b" videoId="b" title="Second" />
    </StrictMode>,
  );
  fireEvent.click(play("First"));
  fireEvent.click(play("Second"));
  expect(document.querySelectorAll(script)).toHaveLength(1);
  const { Player, playVideo, seekTo, options } = stubPlayer();
  window.onYouTubeIframeAPIReady?.();
  await waitFor(() => expect(Player).toHaveBeenCalledTimes(2));
  expect(options()).toMatchObject({
    videoId: "a",
    host: "https://www.youtube-nocookie.com",
    playerVars: { cc_load_policy: 1, cc_lang_pref: "ru" },
  });
  act(() => options().events.onReady());
  expect(playVideo).toHaveBeenCalledOnce();
  expect(seekTo).not.toHaveBeenCalled();
});

it.each(["timeout", "error", "unmount"])(
  "destroys the player and ignores late readiness after %s",
  async (reason) => {
    vi.useFakeTimers();
    const { options, playVideo, destroy } = stubPlayer();
    show();
    fireEvent.click(play());
    screen.getByRole("status");
    await act(async () => {});
    const { events } = options();
    act(() => {
      if (reason === "timeout") vi.advanceTimersByTime(15000);
      else if (reason === "error") events.onError();
      else cleanup();
    });
    act(() => events.onReady());
    expect(playVideo).not.toHaveBeenCalled();
    if (reason !== "unmount") screen.getByRole("alert");
    cleanup();
    expect(destroy).toHaveBeenCalledOnce();
  },
);

it("keeps keyboard focus on the player when the cover goes away", () => {
  stubPlayer();
  show();
  fireEvent.click(play());
  expect(screen.queryByRole("button")).toBeNull();
  expect(document.activeElement).toBe(
    document.querySelector('[data-slot="player"]'),
  );
});

it("loads on a jump and plays from the latest requested second", async () => {
  const { Player, seekTo, playVideo, options } = stubPlayer();
  const ref = show();
  await act(async () => {});
  expect(Player).not.toHaveBeenCalled();
  act(() => expect(ref.current?.seekTo(42)).toBe(true));
  await waitFor(() => expect(Player).toHaveBeenCalledOnce());
  act(() => expect(ref.current?.seekTo(50)).toBe(true));
  expect(seekTo).not.toHaveBeenCalled();
  act(() => options().events.onReady());
  expect(seekTo).toHaveBeenCalledExactlyOnceWith(50, true);
  expect(playVideo).toHaveBeenCalledOnce();
  expect(ref.current?.seekTo(7)).toBe(true);
  expect(seekTo).toHaveBeenLastCalledWith(7, true);
  expect(Player).toHaveBeenCalledOnce();
});

it("links to the requested second when the player fails to load", async () => {
  const { Player, options } = stubPlayer();
  const ref = show();
  act(() => void ref.current?.seekTo(754));
  await waitFor(() => expect(Player).toHaveBeenCalledOnce());
  act(() => options().events.onError());
  screen.getByRole("alert");
  expect(
    screen
      .getByRole("link", { name: "Watch on YouTube at 12:34" })
      .getAttribute("href"),
  ).toBe("https://www.youtube.com/watch?v=abcdefghijk&t=754s");
  // From now on the caller shows its own link.
  expect(ref.current?.seekTo(8)).toBe(false);
});

it("omits malformed caption languages", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("abcd-US");
  const { Player } = stubPlayer();
  show();
  fireEvent.click(play());
  await waitFor(() => expect(Player).toHaveBeenCalledOnce());
  expect(Player.mock.calls[0]).not.toHaveProperty("1.playerVars.cc_lang_pref");
});
