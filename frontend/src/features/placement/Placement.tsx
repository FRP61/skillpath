import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { StepHeading } from "@/components/ui/step-heading";
import { QuestionForm } from "@/features/level-test/QuestionForm";
import { plural } from "@/lib/plural";
import type { PlacementState } from "./usePlacement";

/** Skips known skills: the rules, the questions, then what was counted. */
export function Placement({
  placement,
  onClose,
}: {
  placement: PlacementState;
  onClose(): void;
}) {
  const { test, index, error, busy } = placement;
  const back = (
    <Button variant="quiet" onClick={onClose}>
      Back to map
    </Button>
  );

  if (test?.submitted)
    return <PlacementResult placement={placement} onClose={onClose} />;

  const question = test?.questions[index];
  if (test && question) {
    const total = test.questions.length;
    return (
      <QuestionForm
        key={index}
        focus
        question={question}
        topic={question.skill_name}
        number={index + 1}
        total={total}
        choice={placement.choice}
        onChoose={placement.choose}
        onNext={() =>
          index + 1 < total ? placement.go(index + 1) : placement.submit()
        }
        onRestart={placement.restart}
        busy={busy}
        error={index === total - 1 ? error : undefined}
      >
        {index > 0 && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => placement.go(index - 1)}
          >
            Back
          </Button>
        )}
        {back}
      </QuestionForm>
    );
  }
  if (busy)
    return (
      <div className="grid gap-6">
        <StepHeading key="waiting" focus>
          Preparing your questions
        </StepHeading>
        <Loading>This may take 20 seconds or longer.</Loading>
        <div className="-ml-6">{back}</div>
      </div>
    );
  if (error)
    return (
      <div className="grid gap-6">
        <StepHeading key="failed" focus>
          The test is not ready
        </StepHeading>
        <ErrorMessage>{error.message}</ErrorMessage>
        {error.final ? (
          <Button className="w-fit" onClick={onClose}>
            Back to map
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={placement.start}>Try again</Button>
            {back}
          </div>
        )}
      </div>
    );
  return (
    <div className="grid gap-6">
      <StepHeading key="intro" focus>
        Skip what you already know
      </StepHeading>
      <p>
        Answer two questions about each of your next unfinished skills, up to
        six skills.
      </p>
      <ul className="grid list-disc gap-3 pl-5 text-muted">
        <li>AI writes the questions, so they can contain mistakes.</li>
        <li>
          If both answers about a skill are right, it is completed without a
          quiz. The skills it depends on must be completed too.
        </li>
        <li>You get no XP for skipped skills.</li>
        <li>You can take this test only once for this map.</li>
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={placement.start}>Start the test</Button>
        {back}
      </div>
    </div>
  );
}

function PlacementResult({
  placement: { test, unlocked },
  onClose,
}: {
  placement: PlacementState;
  onClose(): void;
}) {
  const skipped = test?.skipped_skill_ids ?? [];
  // Every skipped skill has questions, and they carry its name.
  const names = new Map(test?.questions.map((q) => [q.skill_id, q.skill_name]));
  return (
    <div className="grid gap-6">
      <StepHeading focus>
        {skipped.length
          ? plural(skipped.length, "skill") + " skipped"
          : "No skills skipped"}
      </StepHeading>
      {skipped.length > 0 ? (
        <>
          <ul
            aria-label="Skipped skills"
            className="divide-y divide-line border-y border-line"
          >
            {skipped.map((id) => (
              <li key={id} dir="auto" className="py-4 text-lg wrap-anywhere">
                {names.get(id)}
              </li>
            ))}
          </ul>
          <p className="text-muted">
            Completed on your map without XP. You can still open their lessons.
          </p>
          {unlocked > 0 && (
            <p className="text-lg tabular-nums">
              {plural(unlocked, "skill")} unlocked
            </p>
          )}
        </>
      ) : (
        <p className="text-muted">
          A skill is skipped only when both answers are right and the skills it
          depends on are completed. Continue with the lessons on your map.
        </p>
      )}
      <p className="text-muted">You can’t take this test again for this map.</p>
      <Button className="w-fit" onClick={onClose}>
        Back to map
      </Button>
    </div>
  );
}
