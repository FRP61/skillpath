import { Link } from "react-router";
import { Button, buttonStyles } from "@/components/ui/button";
import { StepHeading } from "@/components/ui/step-heading";
import { plural } from "@/lib/plural";

/** The end of a round, or an empty queue when nothing was answered. */
export function RoundResult({
  score,
  waiting,
  focus,
  onNext,
}: {
  score: { known: number; total: number };
  /** Cards that are due but did not fit into this round. */
  waiting: number;
  focus: boolean;
  onNext(): void;
}) {
  const empty = score.total === 0;
  return (
    <div className="max-w-xl">
      <StepHeading focus={focus}>
        {empty ? "No cards to review right now" : "Round finished"}
      </StepHeading>
      {empty ? (
        <div className="mt-4 space-y-3 text-muted">
          <p>
            Press “Make flashcards” in a lesson to get cards you can review
            straight away.
          </p>
          <p>
            Quiz questions you miss become cards too. They come back after 12
            hours.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3 text-lg tabular-nums">
          <p>
            You knew {score.known} of {plural(score.total, "card")}.
          </p>
          {score.known < score.total && (
            <p className="text-muted">
              The ones you didn't know come back in 12 hours.
            </p>
          )}
          {waiting > 0 && (
            <p>
              {plural(waiting, "more card")} {waiting === 1 ? "is" : "are"}{" "}
              waiting.
            </p>
          )}
        </div>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        {waiting > 0 && <Button onClick={onNext}>Next round</Button>}
        <Link
          to="/today"
          className={buttonStyles({
            variant: waiting > 0 ? "secondary" : "primary",
          })}
        >
          Back to today
        </Link>
      </div>
    </div>
  );
}
