import { useState } from "react";
import { CircleCheck } from "lucide-react";
import type { components } from "@/api/schema";
import { Button } from "@/components/ui/button";
import { ResultHeading } from "@/components/ui/result-heading";

/** What to do, how, and what the review will look at. */
export function PracticeTask({
  task,
}: {
  task: components["schemas"]["HomeworkView"];
}) {
  const [hint, setHint] = useState(false);
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <ResultHeading>
          <span dir="auto">{task.title}</span>
        </ResultHeading>
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <p className="text-muted tabular-nums">
            About {task.minutes} minutes
          </p>
          {task.practice_done && (
            <p className="flex items-center gap-2">
              <CircleCheck
                aria-hidden="true"
                size={20}
                strokeWidth={1.75}
                className="text-accent"
              />
              Practice passed
            </p>
          )}
        </div>
      </div>
      <p dir="auto" className="leading-7 whitespace-pre-wrap">
        {task.task}
      </p>
      <div>
        <h4 className="font-medium">Steps</h4>
        <ol className="mt-3 list-decimal space-y-2 pl-6 marker:text-muted">
          {task.steps.map((step, i) => (
            <li key={i} dir="auto">
              {step}
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h4 className="font-medium">What the review checks</h4>
        <ul className="mt-3 list-disc space-y-2 pl-6 marker:text-muted">
          {task.criteria.map((criterion, i) => (
            <li key={i} dir="auto">
              {criterion}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <Button
          variant="quiet"
          className="-ml-6"
          aria-expanded={hint}
          onClick={() => setHint(!hint)}
        >
          {hint ? "Hide hint" : "Show hint"}
        </Button>
        {hint && (
          <p dir="auto" className="mt-2">
            {task.hint}
          </p>
        )}
      </div>
    </div>
  );
}
