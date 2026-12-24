import type { ReactNode } from "react";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { Radio } from "@/components/ui/radio";
import { StepHeading } from "@/components/ui/step-heading";
import type { LevelTestError } from "./errorMessage";

/** One question of the level test or the skip test. Give each question its own key to move the focus. */
export function QuestionForm({
  question,
  topic,
  number,
  total,
  choice,
  onChoose,
  onNext,
  onRestart,
  busy = false,
  error,
  focus = false,
  children,
}: {
  question: components["schemas"]["LevelQuestionView"];
  /** The skill the question is about. */
  topic?: string;
  number: number;
  total: number;
  choice: number | undefined;
  onChoose(option: number): void;
  /** Goes on, or sends the answers after the last question. */
  onNext(): void;
  /** Used instead of `onNext` after an error that names a restart. */
  onRestart?(): void;
  busy?: boolean;
  error?: LevelTestError;
  focus?: boolean;
  /** More buttons after the main one. */
  children?: ReactNode;
}) {
  const restart = error?.restart;
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (choice === undefined) return;
        if (restart) onRestart?.();
        else onNext();
      }}
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        <legend className="mb-6">
          <span className="mb-3 block wrap-anywhere text-muted tabular-nums">
            Question {number} of {total}{" "}
            {topic && (
              <>
                · <bdi>{topic}</bdi>{" "}
              </>
            )}
          </span>
          <StepHeading
            focus={focus}
            dir="auto"
            className="text-2xl text-wrap whitespace-pre-line sm:text-3xl"
          >
            {question.prompt}
          </StepHeading>
        </legend>
        {question.options.map((option, i) => (
          <label
            key={i}
            className="flex min-h-14 cursor-pointer items-center gap-4 rounded-[1.75rem] border border-field px-4 py-3 transition-colors hover:bg-surface has-checked:border-accent has-disabled:cursor-default has-disabled:text-muted"
          >
            <Radio
              name="option"
              value={i}
              checked={choice === i}
              onChange={() => onChoose(i)}
            />
            <span dir="auto" className="min-w-0 wrap-anywhere">
              {option}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-muted">
        AI-generated test. It can contain mistakes.
      </p>
      {error && <ErrorMessage>{error.message}</ErrorMessage>}
      {busy && <Loading>Checking your answers…</Loading>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={choice === undefined || busy}>
          {restart ?? (number < total ? "Next" : "Finish the test")}
        </Button>
        {children}
      </div>
    </form>
  );
}
