import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { loadYouTube } from "@/lib/youtube";
import { PlayerCover } from "./PlayerCover";
import { WatchAtLink } from "./useVideoJump";

export interface PlayerHandle {
  /** False when the player cannot play, so the caller offers a link instead. */
  seekTo(seconds: number): boolean;
}

/** Nothing is requested from YouTube before Play or a jump: its script sets cookies. */
export function YouTubePlayer({
  videoId,
  title,
  ref,
}: {
  videoId: string;
  title: string;
  ref?: Ref<PlayerHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const ready = useRef<((seconds: number) => void) | null>(null);
  // The second asked for while the player is still loading.
  const wanted = useRef<number | undefined>(undefined);
  const [phase, setPhase] = useState<"cover" | "loading" | "ready" | "failed">(
    "cover",
  );
  const started = phase === "loading" || phase === "ready";
  const failed = phase === "failed";
  useImperativeHandle(
    ref,
    () => ({
      seekTo(seconds) {
        if (failed) return false;
        if (ready.current) ready.current(seconds);
        else {
          wanted.current = seconds;
          setPhase("loading");
        }
        // Does nothing while the player is already in view (the sticky column).
        box.current?.scrollIntoView?.({ block: "nearest" });
        return true;
      },
    }),
    [failed],
  );
  useEffect(() => {
    if (!started) return;
    let active = true;
    let player: InstanceType<NonNullable<Window["YT"]>["Player"]> | undefined;
    const container = host.current!;
    function fail() {
      if (active) {
        active = false;
        ready.current = null;
        setPhase("failed");
      }
    }
    const timer = window.setTimeout(fail, 15000);
    void loadYouTube()
      .then((yt) => {
        if (!active) return;
        // YouTube replaces this child with an iframe. React owns the outer div.
        const target = document.createElement("div");
        container.append(target);
        const language = navigator.language.split("-")[0]?.toLowerCase() ?? "";
        player = new yt.Player(target, {
          videoId,
          // Privacy-enhanced mode; has nothing to do with the `host` ref.
          host: "https://www.youtube-nocookie.com",
          playerVars: {
            cc_load_policy: 1,
            ...(/^[a-z]{2,3}$/.test(language)
              ? { cc_lang_pref: language }
              : {}),
            hl: "en",
            origin: location.origin,
          },
          events: {
            onReady() {
              if (!active) return;
              clearTimeout(timer);
              setPhase("ready");
              ready.current = (seconds) => player?.seekTo(seconds, true);
              if (wanted.current !== undefined) ready.current(wanted.current);
              wanted.current = undefined;
              player?.playVideo();
            },
            onError: fail,
          },
        });
      })
      .catch(fail);
    return () => {
      active = false;
      clearTimeout(timer);
      ready.current = null;
      player?.destroy();
      container.replaceChildren();
    };
  }, [videoId, started]);
  return (
    <>
      <div
        hidden={failed}
        ref={box}
        data-slot="player"
        tabIndex={-1}
        // YouTube asks for at least 200 x 200 px. Without max-w-full that height
        // would widen the box through its aspect ratio on a phone.
        className="relative aspect-video min-h-50 max-w-full scroll-my-4 overflow-hidden rounded-panel bg-surface [&_iframe]:size-full"
      >
        {phase === "cover" && (
          <PlayerCover
            title={title}
            onPlay={() => {
              setPhase("loading");
              // The cover goes away, and focus would be lost with it.
              box.current?.focus({ preventScroll: true });
            }}
          />
        )}
        {phase === "loading" && (
          <div className="absolute inset-0 grid place-items-center">
            <Loading>Loading video…</Loading>
          </div>
        )}
        <div ref={host} className="absolute inset-0 empty:hidden" />
      </div>
      {failed && (
        <>
          <ErrorMessage>
            This video can't play here. Watch on YouTube or choose another
            video.
          </ErrorMessage>
          {wanted.current !== undefined && (
            <WatchAtLink videoId={videoId} seconds={wanted.current} />
          )}
        </>
      )}
    </>
  );
}
