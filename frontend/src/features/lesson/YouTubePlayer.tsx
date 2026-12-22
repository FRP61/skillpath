import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { ErrorMessage } from "@/components/ui/message";
import { loadYouTube } from "@/lib/youtube";
export interface PlayerHandle {
  seekTo(seconds: number): boolean;
}
export function YouTubePlayer({
  videoId,
  ref,
}: {
  videoId: string;
  ref?: Ref<PlayerHandle>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const ready = useRef<PlayerHandle | null>(null);
  const [failed, setFailed] = useState(false);
  useImperativeHandle(
    ref,
    () => ({
      seekTo(seconds) {
        const played = ready.current?.seekTo(seconds) ?? false;
        // Does nothing while the player is already in view (the sticky column).
        if (played) host.current?.scrollIntoView?.({ block: "nearest" });
        return played;
      },
    }),
    [],
  );
  useEffect(() => {
    let active = true;
    let player: InstanceType<NonNullable<Window["YT"]>["Player"]> | undefined;
    const container = host.current!;
    function fail() {
      if (active) {
        ready.current = null;
        setFailed(true);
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
              setFailed(false);
              ready.current = {
                seekTo(seconds) {
                  player?.seekTo(seconds, true);
                  return !!player;
                },
              };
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
  }, [videoId]);
  return (
    <>
      <div
        hidden={failed}
        ref={host}
        data-slot="player"
        // YouTube asks for at least 200 x 200 px. Without max-w-full that height
        // would widen the box through its aspect ratio on a phone.
        className="aspect-video min-h-50 max-w-full scroll-my-4 overflow-hidden rounded-panel bg-surface [&_iframe]:size-full"
      />
      {failed && (
        <ErrorMessage>
          This video can't play here. Watch on YouTube or choose another video.
        </ErrorMessage>
      )}
    </>
  );
}
