import { useRef, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorMessage } from "@/components/ui/message";
import { Textarea } from "@/components/ui/textarea";
import { GoalExamples } from "./GoalExamples";

/** Trimmed length in characters, counted as the server does (an emoji is one). */
const lengthOf = (value: string) => Array.from(value.trim()).length;

/** The first step: the goal and, if there is one, a job posting. Sends nothing itself. */
export function GoalForm({
  text,
  onText,
  posting,
  onPosting,
  onTest,
  onSkip,
}: {
  text: string;
  onText(value: string): void;
  posting: string;
  onPosting(value: string): void;
  onTest(): void;
  onSkip(): void;
}) {
  const [open, setOpen] = useState(!!posting);
  // The focus follows a click on Add or Remove, but not the first render.
  const [toggled, setToggled] = useState(false);
  const [invalid, setInvalid] = useState<"goal" | "posting">();
  const goalField = useRef<HTMLInputElement>(null);
  const postingField = useRef<HTMLTextAreaElement>(null);

  function next(proceed: () => void) {
    const goal = lengthOf(text);
    const job = lengthOf(posting);
    if (goal < 3 || goal > 200) {
      setInvalid("goal");
      goalField.current?.focus();
    } else if (job > 0 && (job < 40 || job > 4000)) {
      setInvalid("posting");
      postingField.current?.focus();
    } else proceed();
  }
  function changeGoal(value: string) {
    onText(value);
    if (invalid === "goal") setInvalid(undefined);
  }
  function toggle() {
    setOpen(!open);
    setToggled(true);
    if (open) onPosting("");
    if (invalid === "posting") setInvalid(undefined);
  }

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        next(onTest);
      }}
    >
      <div className="grid gap-3">
        <label htmlFor="goal" className="text-muted">
          Your learning goal
        </label>
        <Input
          ref={goalField}
          id="goal"
          placeholder="Become a computer vision engineer"
          value={text}
          onChange={(event) => changeGoal(event.target.value)}
          aria-invalid={invalid === "goal"}
          aria-describedby="goal-help"
        />
        <span id="goal-help" className="text-sm text-muted">
          3 to 200 characters
        </span>
        <GoalExamples text={text} onPick={changeGoal} />
      </div>
      {open ? (
        <div className="grid gap-3">
          <label htmlFor="posting" className="text-muted">
            Job posting (optional)
          </label>
          <Textarea
            ref={postingField}
            id="posting"
            autoFocus={toggled}
            placeholder="Paste the text of a job or internship"
            value={posting}
            onChange={(event) => {
              onPosting(event.target.value);
              setInvalid(undefined);
            }}
            aria-invalid={invalid === "posting"}
            aria-describedby="posting-help"
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <span id="posting-help" className="text-sm text-muted">
              40 to 4,000 characters
            </span>
            <Button variant="quiet" className="-mx-6" onClick={toggle}>
              Remove job posting
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant="quiet"
          className="-ml-6 w-fit"
          autoFocus={toggled}
          onClick={toggle}
        >
          <Plus aria-hidden="true" size={20} strokeWidth={1.75} />
          Add a job posting (optional)
        </Button>
      )}
      {invalid && (
        <ErrorMessage>
          {invalid === "goal"
            ? "Enter a goal between 3 and 200 characters."
            : "Paste between 40 and 4,000 characters of the job posting, or remove it."}
        </ErrorMessage>
      )}
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="large" className="w-full sm:w-fit">
            Take the level test
            <ArrowRight aria-hidden="true" size={24} strokeWidth={1.75} />
          </Button>
          <Button
            variant="quiet"
            className="w-full sm:w-fit"
            onClick={() => next(onSkip)}
          >
            Skip the test
          </Button>
        </div>
        <p className="text-sm text-muted">
          8 questions on your goal, so the map starts at your level.
        </p>
      </div>
    </form>
  );
}
