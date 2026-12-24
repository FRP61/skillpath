import { Check } from "lucide-react";
import type { components } from "@/api/schema";
import { plural } from "@/lib/plural";

type PassportView = components["schemas"]["PassportView"];
type ProvenSkill = components["schemas"]["ProvenSkill"];

/** The server sends a day without a time. Read and written in UTC, it stays the same day everywhere. */
const formatDay = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** What a stranger with the link sees. A student typed the goals and the name: show them only as text. */
export function Passport({ passport }: { passport: PassportView }) {
  const { name, level, xp, goals } = passport;
  const count = goals.reduce((sum, goal) => sum + goal.skills.length, 0);
  return (
    <>
      {name && <p className="mb-2 text-muted">Skill passport</p>}
      <h1
        dir="auto"
        className="text-3xl leading-tight tracking-tight wrap-anywhere sm:text-4xl"
      >
        {name || "Skill passport"}
      </h1>
      <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-lg text-muted tabular-nums">
        <span>Level {level}</span>
        <span>{xp.toLocaleString("en")} XP</span>
        {count > 0 && <span>{plural(count, "skill")} proved</span>}
      </p>
      {count > 0 ? (
        <>
          {goals.map((goal, i) => (
            <section key={i} className="mt-12">
              <h2 dir="auto" className="text-2xl tracking-tight wrap-anywhere">
                {goal.goal}
              </h2>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {goal.skills.map((skill, j) => (
                  <Skill key={j} skill={skill} />
                ))}
              </ul>
            </section>
          ))}
          <p className="mt-8 text-sm text-muted">
            AI writes the quizzes and reviews the practice. The student chose
            the name, and SkillPath does not check it.
          </p>
        </>
      ) : (
        <section className="mt-12 border-t border-line pt-8">
          <h2 className="text-2xl tracking-tight">No proven skills yet</h2>
          <p className="mt-2 text-muted">
            A skill appears here after its quiz or practice is passed.
          </p>
        </section>
      )}
    </>
  );
}

function Skill({ skill }: { skill: ProvenSkill }) {
  const { passed_on, quiz_correct, quiz_total, practice_passed } = skill;
  return (
    <li className="flex gap-4 py-5">
      <Check
        aria-hidden="true"
        size={20}
        strokeWidth={1.75}
        className="mt-1 shrink-0 text-accent"
      />
      <div className="flex min-w-0 grow flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <h3 dir="auto" className="min-w-0 text-lg wrap-anywhere">
          {skill.name}
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-muted tabular-nums">
          {passed_on && (
            <span>
              {quiz_correct !== null && quiz_total !== null
                ? `Quiz ${quiz_correct} of ${quiz_total}`
                : "Quiz passed"}
            </span>
          )}
          {practice_passed && <span>Practice passed</span>}
          {passed_on && (
            <time dateTime={passed_on}>{formatDay(passed_on)}</time>
          )}
        </div>
      </div>
    </li>
  );
}
