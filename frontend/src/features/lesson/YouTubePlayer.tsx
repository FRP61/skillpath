import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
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
        return ready.current?.seekTo(seconds) ?? false;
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
        className="aspect-video overflow-hidden rounded-panel bg-surface [&_iframe]:size-full"
      />
      {failed && (
        <p role="alert">
          This video can't play here. Watch on YouTube or choose another video.
        </p>
      )}
    </>
  );
}
