import { useState, type RefObject } from "react";
import { buttonStyles } from "@/components/ui/button";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { youtubeId } from "@/lib/youtube";
export function timestamp(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return (
    (hours ? hours + ":" : "") +
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0")
  );
}

/** The way out when the player cannot play: the same second on YouTube. */
export function WatchAtLink({
  videoId,
  seconds,
}: {
  videoId: string;
  seconds: number;
}) {
  return (
    <a
      className={buttonStyles({ variant: "secondary" })}
      target="_blank"
      rel="noopener noreferrer"
      href={
        "https://www.youtube.com/watch?v=" + videoId + "&t=" + seconds + "s"
      }
    >
      Watch on YouTube at {timestamp(seconds)}
    </a>
  );
}

export function useVideoJump(
  player: RefObject<PlayerHandle | null>,
  videoId: string,
) {
  const [fallback, setFallback] = useState<number>();
  function jump(seconds: number) {
    setFallback(player.current?.seekTo(seconds) ? undefined : seconds);
  }
  const fallbackLink = (
    <>
      {fallback !== undefined &&
        (youtubeId.test(videoId) ? (
          <WatchAtLink videoId={videoId} seconds={fallback} />
        ) : (
          <p>This video is unavailable. Choose another video.</p>
        ))}
    </>
  );
  return { jump, fallbackLink };
}
