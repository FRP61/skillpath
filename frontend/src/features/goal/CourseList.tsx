import type { Ref } from "react";
import { Radio } from "@/components/ui/radio";

/**
 * The subjects a student can start from, each with a course in seed/sources.json.
 * `goal` goes to the server as the goal text. The first one is the demo goal:
 * its answers are cached under this exact text.
 */
const courses = [
  {
    field: "Computer vision",
    course: "MIT Machine Vision, CS50 AI and more",
    goal: "Computer Vision Engineer",
  },
  { field: "Python", course: "CS50 Python", goal: "Learn Python programming" },
  {
    field: "Economics",
    course: "MIT 14.01 Microeconomics",
    goal: "Learn microeconomics",
  },
  {
    field: "Biology",
    course: "MIT 7.016 Introductory Biology",
    goal: "Learn introductory biology",
  },
  {
    field: "Psychology",
    course: "MIT 9.00SC Psychology",
    goal: "Learn introductory psychology",
  },
  {
    field: "Statistics, data science",
    course: "MIT 18.650 Statistics",
    goal: "Learn statistics for data science",
  },
  {
    field: "Algorithms",
    course: "MIT 6.006 Algorithms",
    goal: "Learn algorithms",
  },
  { field: "Databases", course: "CS50 SQL", goal: "Learn SQL databases" },
];

export function CourseList({
  goal,
  onPick,
  invalid,
  firstField,
}: {
  goal: string;
  onPick(goal: string): void;
  invalid: boolean;
  firstField: Ref<HTMLInputElement>;
}) {
  return (
    <div className="grid gap-3">
      <span id="course-label" className="text-muted">
        Pick a course
      </span>
      <div
        role="radiogroup"
        aria-labelledby="course-label"
        aria-describedby={invalid ? "course-help goal-error" : "course-help"}
        aria-required="true"
        aria-invalid={invalid}
        className="grid gap-2 sm:grid-cols-2"
      >
        {courses.map((item, index) => (
          <label
            key={item.goal}
            className="flex min-h-16 cursor-pointer items-center gap-3 rounded-3xl border border-field px-4 py-2 has-checked:border-accent"
          >
            <Radio
              ref={index === 0 ? firstField : undefined}
              name="course"
              value={item.goal}
              checked={goal === item.goal}
              onChange={() => onPick(item.goal)}
            />
            <span className="grid">
              <span>{item.field}</span>
              <span className="text-sm text-muted">{item.course}</span>
            </span>
          </label>
        ))}
      </div>
      <p id="course-help" className="text-sm text-muted">
        Each skill gets a lecture picked from all our open courses.
      </p>
    </div>
  );
}
