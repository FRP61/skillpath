import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { ErrorMessage, Loading } from "@/components/ui/message";
import { Radio } from "@/components/ui/radio";
import { StepHeading } from "@/components/ui/step-heading";

export type Level = components["schemas"]["GoalCreate"]["level"];
export const levelNames: Record<Level, string> = {
  beginner: "Beginner",
  some: "Some experience",
};

/** The last step before a map: the student confirms the level. */
export function LevelForm({
  heading,
  children,
  level,
  onLevel,
  submitLabel,
  backLabel,
  onBack,
  onSubmit,
  busy,
  error,
}: {
  heading: string;
  children: ReactNode;
  level: Level;
  onLevel(level: Level): void;
  submitLabel: string;
  backLabel: string;
  onBack(): void;
  onSubmit(): void;
  busy: boolean;
  error: string;
}) {
  return (
    <form
      className="grid gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div>
        <StepHeading focus>{heading}</StepHeading>
        <div className="mt-4 grid gap-3 text-muted">{children}</div>
      </div>
      <fieldset disabled={busy} className="flex flex-wrap gap-x-10 gap-y-1">
        <legend className="mb-2 text-muted">Your experience</legend>
        {(Object.keys(levelNames) as Level[]).map((value) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer items-center gap-3"
          >
            <Radio
              name="level"
              value={value}
              checked={level === value}
              onChange={() => onLevel(value)}
            />
            {levelNames[value]}
          </label>
        ))}
      </fieldset>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          size="large"
          className="w-full sm:w-fit"
          disabled={busy}
        >
          {busy ? "Building your map…" : submitLabel}
          {!busy && (
            <ArrowRight aria-hidden="true" size={24} strokeWidth={1.75} />
          )}
        </Button>
        <Button
          variant="quiet"
          className="w-full sm:w-fit"
          disabled={busy}
          onClick={onBack}
        >
          {backLabel}
        </Button>
      </div>
      {busy && <Loading>This may take 20 seconds or longer.</Loading>}
    </form>
  );
}
