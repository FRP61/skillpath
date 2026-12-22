import { useLayoutEffect, useRef, type RefObject } from "react";
import { CheckCircle, XCircle } from "lucide-react";
import type { components } from "@/api/schema";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { timestamp, useVideoJump } from "@/features/lesson/useVideoJump";
type Schema = components["schemas"];
export type Question = Schema["QuestionView"] & {
  result?: Schema["AnswerResponse"];
};
export function Feedback({
  question: q,
  video,
  player,
  sameVideo,
}: {
  video: Schema["VideoDTO"];
  player: RefObject<PlayerHandle | null>;
  question: Question;
  sameVideo: boolean;
}) {
  const { jump, fallbackLink } = useVideoJump(player, video.youtube_id);
  const block = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (q.result) block.current?.focus({ preventScroll: true });
  }, [q.result]);
  const seconds = q.start_seconds;
  const Icon = q.correct ? CheckCircle : XCircle;
  return (
    <div
      ref={block}
      tabIndex={-1}
      className="space-y-2 rounded-action bg-surface p-4"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Icon size={20} aria-hidden />
        <strong>{q.correct ? "Correct" : "Incorrect"}</strong>
        {q.result && <span>+{q.result.xp_earned} XP</span>}
        {(!q.result || q.result.already_answered) && (
          <span>Already answered</span>
        )}
      </div>
      {!q.correct && q.choice_index != null && (
        <p>Your answer: {q.options[q.choice_index]}</p>
      )}
      {q.correct_index != null && (
        <p>Correct answer: {q.options[q.correct_index]}</p>
      )}
      <p dir="auto">{q.explanation}</p>
      {sameVideo && seconds != null && (
        <button
          className="block font-semibold text-accent underline"
          onClick={() => jump(seconds)}
        >
          Jump to {timestamp(seconds)}
        </button>
      )}
      {fallbackLink}
    </div>
  );
}
