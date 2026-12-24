import { Button } from "@/components/ui/button";

/** Goals our courses cover. The first is the demo goal: its answers are cached under this exact text. */
const examples = [
  "Computer Vision Engineer",
  "Learn Python programming",
  "Learn linear algebra",
  "Pass my microeconomics exam",
];

/** Example goals and the subjects of the courses in seed/sources.json. */
export function GoalExamples({
  text,
  onPick,
}: {
  text: string;
  onPick(example: string): void;
}) {
  return (
    <div className="grid gap-3">
      <div
        role="group"
        aria-label="Example goals"
        className="flex flex-wrap gap-2"
      >
        {examples.map((example) => (
          <Button
            key={example}
            variant="secondary"
            className="min-h-11 px-4 text-sm aria-pressed:border-accent aria-pressed:text-accent"
            aria-pressed={text.trim() === example}
            onClick={() => onPick(example)}
          >
            {example}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted">
        Videos come from university courses on Python, computer vision and
        machine learning, linear algebra, algorithms, SQL, statistics,
        economics, psychology and biology. For other goals a video may not fit.
      </p>
    </div>
  );
}
