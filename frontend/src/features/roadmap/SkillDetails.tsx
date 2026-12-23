import {
  ArrowRight,
  ClipboardList,
  LockKeyhole,
  MessageCircle,
  PencilLine,
  SquarePlay,
} from "lucide-react";
import { Link } from "react-router";
import { Brackets } from "@/components/ui/brackets";
import { buttonStyles } from "@/components/ui/button";
import type { RoadmapSkill } from "@/lib/roadmap-layout";
import { unlockHint } from "./requirements";

const steps = [
  { name: "Video", Icon: SquarePlay },
  { name: "Ask the tutor", Icon: MessageCircle },
  { name: "Quiz", Icon: ClipboardList },
];

export function SkillDetails({
  skill,
  skills,
}: {
  skill: RoadmapSkill;
  skills: RoadmapSkill[];
}) {
  return (
    <section className="flex flex-col gap-x-8 gap-y-6 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative h-44 shrink-0 overflow-hidden bg-surface sm:h-40 sm:w-64">
        <img
          src="/art/falcon-head.webp"
          alt=""
          className="ml-auto h-full w-4/5 object-cover object-[0_12%]"
        />
        <Brackets className="inset-3" cornerClassName="size-4 sm:size-4" />
      </div>
      <div className="min-w-0 sm:flex-1 sm:basis-72">
        <h2 className="text-2xl tracking-tight wrap-anywhere sm:text-3xl">
          {skill.name}
        </h2>
        <p className="mt-2 text-muted wrap-anywhere">{skill.description}</p>
        <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          {steps.map(({ name, Icon }) => (
            <li key={name} className="flex items-center gap-3">
              <Icon aria-hidden="true" size={22} strokeWidth={1.75} />
              {name}
            </li>
          ))}
          <li className="flex items-center gap-3">
            <PencilLine
              aria-hidden="true"
              size={22}
              strokeWidth={1.75}
              className={skill.practice_done ? "text-accent" : undefined}
            />
            {skill.practice_done ? "Practice passed" : "Practice"}
          </li>
        </ul>
      </div>
      {skill.status === "locked" ? (
        <p className="flex items-start gap-3 text-muted lg:max-w-64">
          <LockKeyhole
            aria-hidden="true"
            size={20}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0 wrap-anywhere">
            {unlockHint(skill, skills)}
          </span>
        </p>
      ) : (
        <Link
          to={`/skills/${skill.id}`}
          className={buttonStyles({ size: "large" })}
        >
          Open lesson
          <ArrowRight aria-hidden="true" size={24} strokeWidth={1.75} />
        </Link>
      )}
    </section>
  );
}
