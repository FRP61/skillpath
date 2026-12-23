import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StepHeading } from "@/components/ui/step-heading";
import { LevelForm, levelNames, type Level } from "@/features/goal/LevelForm";
import { useCreateGoal } from "@/features/goal/useCreateGoal";
import { LevelTest } from "./LevelTest";
import type { LevelTestState } from "./useLevelTest";

/** The level test of an existing map. Another level leads to a new map. */
export function RetakeTest({
  goal,
  test,
  onClose,
  onCreated,
}: {
  goal: string;
  test: LevelTestState;
  onClose(): void;
  onCreated(goalId: string): void;
}) {
  const [picked, setPicked] = useState<Level>();
  const creation = useCreateGoal(onCreated);
  const { result } = test;

  if (!result)
    return <LevelTest test={test} skipLabel="Back to map" onSkip={onClose} />;

  const score = `${result.correct} of ${result.total} correct`;
  const level = picked ?? result.level;
  // The level of the newest map with this goal; the map itself does not name its level.
  const current = result.current_level;
  if (result.level === current)
    return (
      <div className="grid gap-6">
        <StepHeading focus>{score}</StepHeading>
        <p className="text-muted">
          Your level: {levelNames[current]}. Your latest map for this goal
          already matches it.
        </p>
        <Button className="w-fit" onClick={onClose}>
          Back to map
        </Button>
      </div>
    );
  return (
    <LevelForm
      heading={score}
      level={level}
      onLevel={(value) => {
        setPicked(value);
        creation.clearError();
      }}
      submitLabel="Create a new map"
      backLabel="Back to map"
      onBack={onClose}
      onSubmit={() => creation.create({ text: goal, level })}
      busy={creation.busy}
      error={creation.error}
    >
      <p>
        Your level: {levelNames[result.level]}.
        {current && ` Your latest map is for: ${levelNames[current]}.`} A new
        map can fit you better.
      </p>
      <p>
        Your current map and XP stay. The new map will not use a job posting,
        even if you added one before.
      </p>
    </LevelForm>
  );
}
