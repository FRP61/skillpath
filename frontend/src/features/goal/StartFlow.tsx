import { useState } from "react";
import { StepHeading } from "@/components/ui/step-heading";
import { LevelTest } from "@/features/level-test/LevelTest";
import { useLevelTest } from "@/features/level-test/useLevelTest";
import { GoalForm } from "./GoalForm";
import { LevelForm, levelNames, type Level } from "./LevelForm";
import { useCreateGoal } from "./useCreateGoal";

/** From a goal to its map: goal, then the level test or a skip, then the level. */
export function StartFlow({ onCreated }: { onCreated(goalId: string): void }) {
  // Undefined until the student moves, so the first screen does not take the focus.
  const [step, setStep] = useState<"goal" | "test" | "level">();
  const [text, setText] = useState("");
  const [posting, setPosting] = useState("");
  // The student's own choice; it wins over the level from the test.
  const [picked, setPicked] = useState<Level>();
  const goal = text.trim();
  const test = useLevelTest(goal);
  const creation = useCreateGoal(onCreated);
  const { result } = test;
  const level = picked ?? result?.level ?? "beginner";

  function skip() {
    test.cancel();
    setStep("level");
  }
  function changeGoal() {
    if (result) setPicked(level); // a finished test still counts
    test.cancel();
    creation.clearError();
    setStep("goal");
  }
  function createGoal() {
    const job = posting.trim();
    creation.create({ text: goal, level, ...(job && { job_posting: job }) });
  }

  if (step === "level" || (step === "test" && result))
    return (
      <LevelForm
        heading={
          result
            ? `${result.correct} of ${result.total} correct`
            : "How much do you know already?"
        }
        level={level}
        onLevel={(value) => {
          setPicked(value);
          creation.clearError();
        }}
        submitLabel="Create my skill map"
        backLabel="Change goal"
        onBack={changeGoal}
        onSubmit={createGoal}
        busy={creation.busy}
        error={creation.error}
      >
        <p>
          {result
            ? `Your level: ${levelNames[result.level]}. Change it if it feels wrong.`
            : "The map starts from this level."}
        </p>
      </LevelForm>
    );
  if (step === "test")
    return (
      <LevelTest
        test={test}
        skipLabel="Skip the test"
        onSkip={skip}
        onChangeGoal={changeGoal}
      />
    );
  return (
    <>
      <StepHeading
        focus={step === "goal"}
        className="mb-8 text-[clamp(2.25rem,4.2vw,4.5rem)] leading-[1.1] sm:text-[clamp(2.25rem,4.2vw,4.5rem)] sm:leading-[1.1]"
      >
        What goal are you working toward?
      </StepHeading>
      <GoalForm
        text={text}
        onText={(value) => {
          if (value.trim() !== goal) setPicked(undefined);
          setText(value);
        }}
        posting={posting}
        onPosting={setPosting}
        onTest={() => {
          setPicked(undefined);
          setStep("test");
          test.start();
        }}
        onSkip={skip}
      />
    </>
  );
}
