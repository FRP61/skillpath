import { Check, LockKeyhole, PencilLine } from "lucide-react";
import { Brackets } from "@/components/ui/brackets";
import { cn } from "@/components/ui/utils";
import type { RoadmapSkill } from "@/lib/roadmap-layout";

const circles = {
  done: "border-accent bg-accent text-on-accent",
  open: "border-accent bg-page",
  locked: "border-field bg-page text-muted",
};
const statusNames = { done: "completed", open: "open", locked: "locked" };

/** A skill as a status circle with its name; used by the map and the phone route. */
export function SkillButton({
  skill,
  selected,
  onSelect,
  className,
}: {
  skill: RoadmapSkill;
  selected: boolean;
  onSelect(skillId: string, pointer: boolean): void;
  className?: string;
}) {
  const { status, name, practice_done } = skill;
  return (
    <button
      type="button"
      aria-label={`${name}, ${statusNames[status]}${practice_done ? ", practice passed" : ""}`}
      aria-pressed={selected}
      title={name}
      onClick={(event) => onSelect(skill.id, event.detail > 0)}
      // The focus ring goes around the circle, not around the whole block.
      className={cn(
        "group flex cursor-pointer items-center outline-none",
        className,
      )}
    >
      <span
        className={cn(
          "relative grid size-13 shrink-0 place-items-center rounded-full border-3 outline-offset-4 outline-text group-focus-visible:outline-2",
          circles[status],
        )}
      >
        {status === "done" && (
          <Check aria-hidden="true" size={26} strokeWidth={2.5} />
        )}
        {status === "locked" && (
          <LockKeyhole aria-hidden="true" size={22} strokeWidth={1.75} />
        )}
        {status === "open" && selected && (
          <span className="size-5 rounded-full bg-accent" />
        )}
        {practice_done && (
          <span
            data-slot="practice"
            className="absolute -right-2.5 -bottom-2 grid size-6 place-items-center rounded-full border-2 border-accent bg-page text-accent"
          >
            <PencilLine aria-hidden="true" size={12} strokeWidth={2.5} />
          </span>
        )}
        {selected && (
          <Brackets
            className="-inset-x-7 -inset-y-3.5"
            cornerClassName="size-4 sm:size-4"
          />
        )}
      </span>
      <span className="line-clamp-3 bg-page leading-6 wrap-anywhere">
        {name}
      </span>
    </button>
  );
}
