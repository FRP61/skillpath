import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { StepHeading } from "@/components/ui/step-heading";
import { QuestionForm } from "./QuestionForm";
import type { LevelTestState } from "./useLevelTest";

/** The test from waiting to the last question. The student can leave at any moment. */
export function LevelTest({
  test,
  skipLabel,
  onSkip,
  onChangeGoal,
}: {
  test: LevelTestState;
  skipLabel: string;
  onSkip(): void;
  /** Missing where the goal is fixed, as on the map. */
  onChangeGoal?(): void;
}) {
  const { questions, index, error, busy } = test;
  const question = questions?.[index];
  const skip = (
    <Button variant="quiet" onClick={onSkip}>
      {skipLabel}
    </Button>
  );
  const changeGoal = onChangeGoal && (
    <Button variant="secondary" onClick={onChangeGoal}>
      Change goal
    </Button>
  );

  if (questions && question)
    return (
      <QuestionForm
        key={index}
        focus
        question={question}
        number={index + 1}
        total={questions.length}
        choice={test.choice}
        onChoose={test.choose}
        onNext={() =>
          index + 1 < questions.length ? test.go(index + 1) : test.submit()
        }
        onRestart={test.restart}
        busy={busy}
        error={index === questions.length - 1 ? error : undefined}
      >
        {index > 0 ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => test.go(index - 1)}
          >
            Back
          </Button>
        ) : (
          changeGoal
        )}
        {skip}
      </QuestionForm>
    );
  if (error)
    return (
      <div className="grid gap-6">
        <StepHeading key="failed" focus>
          The test is not ready
        </StepHeading>
        <ErrorMessage>{error.message}</ErrorMessage>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={test.start}>Try again</Button>
          {changeGoal}
          {skip}
        </div>
      </div>
    );
  return (
    <div className="grid gap-6">
      <StepHeading key="waiting" focus>
        Preparing your level test
      </StepHeading>
      <Loading>This may take 20 seconds or longer.</Loading>
      <div className="-ml-6">{skip}</div>
    </div>
  );
}
