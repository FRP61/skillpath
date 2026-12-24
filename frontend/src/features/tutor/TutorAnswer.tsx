import { type RefObject } from "react";
import type { components } from "@/api/schema";
import { TimeChip } from "@/features/lesson/TimeChip";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { timestamp, useVideoJump } from "@/features/lesson/useVideoJump";
import type { Language } from "./answerLanguage";
import { parseMarkers } from "./markers";

export function TutorAnswer({
  response,
  language,
  player,
  videoId,
}: {
  response: components["schemas"]["TutorResponse"];
  /** The language the answer was asked in. */
  language: Language;
  player: RefObject<PlayerHandle | null>;
  videoId: string;
}) {
  const { jump, fallbackLink } = useVideoJump(player, videoId);
  const { answer, citations, from_source } = response;
  // "auto" goes by the first letter, so an Arabic answer that opens with a Latin
  // term, such as "RAG", would read from left to right.
  const rtl = language === "ar" && /\p{Script=Arabic}/u.test(answer);
  return (
    <>
      <div className="flex flex-wrap gap-x-4 text-sm text-muted">
        <p>AI tutor. It can make mistakes.</p>
        {!from_source && <p>Not from the video</p>}
      </div>
      <p
        lang={language === "ar" && !rtl ? "en" : language}
        dir={rtl ? "rtl" : "auto"}
        className="leading-8 whitespace-pre-wrap"
      >
        {from_source
          ? parseMarkers(answer, citations).map((part, i) =>
              typeof part === "string" ? (
                part
              ) : (
                <TimeChip
                  key={i}
                  seconds={part.start_seconds}
                  label={
                    "[" +
                    part.number +
                    "] Jump to " +
                    timestamp(part.start_seconds)
                  }
                  onJump={jump}
                />
              ),
            )
          : answer}
      </p>
      {from_source && citations.length > 0 && (
        <ul className="space-y-4">
          {citations.map((c) => (
            <li key={c.number} className="flex items-start gap-3">
              <TimeChip
                seconds={c.start_seconds}
                label={"Jump to " + timestamp(c.start_seconds) + ": " + c.quote}
                onJump={jump}
              />
              <span
                dir="auto"
                className="line-clamp-2 min-w-0 flex-1 text-sm leading-7 text-muted"
              >
                {c.quote}
              </span>
            </li>
          ))}
        </ul>
      )}
      {fallbackLink}
    </>
  );
}
