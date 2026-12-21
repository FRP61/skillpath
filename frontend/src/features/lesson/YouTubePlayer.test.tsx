// @vitest-environment jsdom
import { createRef } from "react";
import { render, waitFor, act } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { YouTubePlayer, type PlayerHandle } from "./YouTubePlayer";
it("shares the script and seeks after ready with browser captions", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("RU-RU");
  const ref = createRef<PlayerHandle>();
  const view = render(
    <>
      <YouTubePlayer videoId="a" ref={ref} />
      <YouTubePlayer videoId="b" />
    </>,
  );
  expect(
    document.querySelectorAll(
      'script[src="https://www.youtube.com/iframe_api"]',
    ),
  ).toHaveLength(1);
  const seek = vi.fn();
  const Player = vi.fn(
    class {
      seekTo = seek;
      destroy = vi.fn();
    },
  );
  vi.stubGlobal("YT", { Player });
  window.onYouTubeIframeAPIReady?.();
  await waitFor(() => expect(Player).toHaveBeenCalledTimes(2));
  const options = vi.mocked(Player).mock.calls[0] as unknown as [
    HTMLElement,
    { events: { onReady: () => void } },
  ];
  expect(options[1]).toMatchObject({
    videoId: "a",
    playerVars: { cc_load_policy: 1, cc_lang_pref: "ru" },
  });
  act(() => options[1].events.onReady());
  ref.current?.seekTo(42);
  expect(seek).toHaveBeenCalledWith(42, true);
  view.unmount();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("omits malformed caption languages", async () => {
  vi.spyOn(navigator, "language", "get").mockReturnValue("abcd-US");
  const Player = vi.fn(
    class {
      destroy = vi.fn();
    },
  );
  vi.stubGlobal("YT", { Player });
  const view = render(<YouTubePlayer videoId="abcdefghijk" />);
  await waitFor(() => expect(Player).toHaveBeenCalledOnce());
  expect(Player.mock.calls[0]).not.toHaveProperty("1.playerVars.cc_lang_pref");
  view.unmount();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
