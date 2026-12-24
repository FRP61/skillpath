import { useLayoutEffect, useRef, type RefObject } from "react";
import { Circle, CircleCheck, CircleX } from "lucide-react";
import type { components } from "@/api/schema";
import { cn } from "@/components/ui/utils";
import { TimeChip } from "@/features/lesson/TimeChip";
import type { PlayerHandle } from "@/features/lesson/YouTubePlayer";
import { useVideoJump } from "@/features/lesson/useVideoJump";
type Schema = components["schemas"];
export type Question = Schema["QuestionView"] & {
  result?: Schema["AnswerResponse"];
};

/** Shared by the answer buttons and the marked answers, so nothing jumps. */
export const optionStyles =
  "flex min-h-14 w-full items-center gap-4 rounded-[1.75rem] border border-field px-4 py-3 text-left";

function AnsweredOption({
  question: q,
  index,
}: {
  question: Question;
  index: number;
}) {
  const chosen = index === q.choice_index;
  const right = index === q.correct_index || (chosen && !!q.correct);
  const Icon = right ? CircleCheck : chosen ? CircleX : Circle;
  const note = right
    ? chosen
      ? "Your answer, correct"
      : "Correct answer"
    : chosen && "Your answer, incorrect";
  return (
    <li
      dir="auto"
      className={cn(
        optionStyles,
        "border-line text-muted",
        chosen && "border-danger text-text",
        right && "border-accent text-text",
      )}
    >
      <Icon
        aria-hidden="true"
        size={24}
        strokeWidth={1.75}
        className={cn(
          "shrink-0",
          right ? "text-accent" : chosen ? "text-danger" : "text-field",
        )}
      />
      <span className="min-w-0">
        {q.options[index]}
        {note && <span className="block text-sm text-muted">{note}</span>}
      </span>
    </li>
  );
}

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
  return (
    <>
      <ul className="space-y-3">
        {q.options.map((_, i) => (
          <AnsweredOption key={i} question={q} index={i} />
        ))}
      </ul>
      <div
        ref={block}
        tabIndex={-1}
        className="space-y-3 pt-1 outline-none"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <strong
            className={cn(
              "text-lg font-medium",
              q.correct ? "text-accent" : "text-danger",
            )}
          >
            {q.correct ? "Correct" : "Incorrect"}
          </strong>
          {q.result && (
            <span className="tabular-nums">+{q.result.xp_earned} XP</span>
          )}
          {(!q.result || q.result.already_answered) && (
            <span className="text-muted">Already answered</span>
          )}
        </div>
        <p dir="auto">{q.explanation}</p>
        {q.result?.review_card_added && (
          <p className="text-sm text-muted">
            Added to your review cards. It comes back in 12 hours.
          </p>
        )}
        {sameVideo && seconds != null && (
          <TimeChip seconds={seconds} onJump={jump} />
        )}
        {fallbackLink}
      </div>
    </>
  );
}
