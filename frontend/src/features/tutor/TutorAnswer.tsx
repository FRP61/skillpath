import { type RefObject } from "react";
import type { components } from "@/api/schema";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { timestamp, useVideoJump } from "@/features/lesson/useVideoJump";
import { parseMarkers } from "./markers";

export function TutorAnswer({
  response,
  player,
  videoId,
}: {
  response: components["schemas"]["TutorResponse"];
  player: RefObject<PlayerHandle | null>;
  videoId: string;
}) {
  const { jump, fallbackLink } = useVideoJump(player, videoId);
  const { answer, citations, from_source } = response;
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
                  className="px-1 font-semibold text-accent underline"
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
        <ul className="divide-y divide-line">
          {citations.map((c) => (
            <li key={c.number}>
              <button
                className="flex w-full items-baseline gap-3 py-3 text-left text-sm hover:bg-surface"
                aria-label={
                  "Jump to " + timestamp(c.start_seconds) + ": " + c.quote
                }
                onClick={() => jump(c.start_seconds)}
              >
                <span className="shrink-0 font-semibold text-accent tabular-nums">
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
      {fallbackLink}
    </>
  );
}
