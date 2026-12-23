import { Link } from "react-router";
import { Button, buttonStyles } from "@/components/ui/button";
import type { BackLink } from "@/features/lesson/LessonHeader";
import type { Question } from "./Feedback";

export function QuizResult({
  questions,
  passed,
  score,
  unlocked,
  back,
  disabled,
  locked,
  onRetry,
}: {
  questions: Question[];
  passed: boolean;
  score: number;
  unlocked: number;
  back: BackLink;
  disabled: boolean;
  /** The server refused a new attempt, so retrying cannot help. */
  locked: boolean;
  onRetry(): void;
}) {
  // XP is known only for answers given on this visit, not for a restored quiz.
  const earned = questions.flatMap((q) =>
    q.result && !q.result.already_answered ? [q.result.xp_earned] : [],
  );
  return (
    <div className="space-y-5 border-t border-line pt-8" role="status">
      <h3 className="text-3xl tracking-tight tabular-nums">
        {passed ? "Passed" : "Failed"} · {score} of {questions.length} correct
      </h3>
      {earned.length > 0 && (
        <p className="text-lg tabular-nums">
          You earned {earned.reduce((sum, xp) => sum + xp, 0)} XP
          {earned.length < questions.length && " on this visit"}
        </p>
      )}
      {unlocked > 0 && (
        <p className="text-lg tabular-nums">
          {unlocked} {unlocked === 1 ? "skill" : "skills"} unlocked
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {!passed && !locked && (
          <Button disabled={disabled} onClick={onRetry}>
            Try again
          </Button>
        )}
        <Link
          className={buttonStyles({
            variant: passed ? "primary" : "secondary",
          })}
          to={back.to}
        >
          {back.label}
        </Link>
      </div>
    </div>
  );
}
