import { useState, type RefObject } from "react";
import type { components } from "@/api/schema";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { youtubeId } from "@/lib/youtube";
import { parseMarkers } from "./markers";

function timestamp(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return (
    (hours ? hours + ":" : "") +
    String(minutes).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0")
  );
}

export function TutorAnswer({
  response,
  player,
  videoId,
}: {
  response: components["schemas"]["TutorResponse"];
  player: RefObject<PlayerHandle | null>;
  videoId: string;
}) {
  const [fallback, setFallback] = useState<number>();
  const { answer, citations, from_source } = response;
  function jump(seconds: number) {
    setFallback(player.current?.seekTo(seconds) ? undefined : seconds);
  }
  return (
    <>
      {!from_source && (
        <p className="text-sm font-semibold">Not from the video</p>
      )}
      <p dir="auto" className="whitespace-pre-wrap">
        {from_source
          ? parseMarkers(answer, citations).map((part, i) =>
              typeof part === "string" ? (
                part
              ) : (
                <button
                  key={i}
                  className="px-1 font-semibold text-brand underline"
                  aria-label={
                    "[" +
                    part.number +
                    "] Jump to " +
                    timestamp(part.start_seconds)
                  }
                  onClick={() => jump(part.start_seconds)}
                >
                  [{part.number}]
                </button>
              ),
            )
          : answer}
      </p>
      {from_source && (
        <ul className="divide-y divide-lilac">
          {citations.map((c) => (
            <li key={c.number}>
              <button
                className="flex w-full items-baseline gap-3 py-3 text-left text-sm hover:bg-lilac"
                aria-label={
                  "Jump to " + timestamp(c.start_seconds) + ": " + c.quote
                }
                onClick={() => jump(c.start_seconds)}
              >
                <span className="shrink-0 font-semibold text-brand tabular-nums">
                  [{c.number}] {timestamp(c.start_seconds)}
                </span>
                <span dir="auto" className="line-clamp-2">
                  {c.quote}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {fallback !== undefined &&
        (youtubeId.test(videoId) ? (
          <a
            className="font-semibold text-brand underline"
            target="_blank"
            rel="noopener noreferrer"
            href={
              "https://www.youtube.com/watch?v=" +
              videoId +
              "&t=" +
              fallback +
              "s"
            }
          >
            Watch on YouTube at {timestamp(fallback)}
          </a>
        ) : (
          <p>This video is unavailable. Choose another video.</p>
        ))}
    </>
  );
}
