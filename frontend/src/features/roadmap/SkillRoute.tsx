import { cn } from "@/components/ui/utils";
import { layoutSkills, type RoadmapSkill } from "@/lib/roadmap-layout";
import { SkillButton } from "./SkillButton";

/** The skill map for phones: the same skills from top to bottom, requirements first. */
export function SkillRoute({
  skills,
  selectedId,
  onSelect,
}: {
  skills: RoadmapSkill[];
  selectedId?: string;
  onSelect(skillId: string, pointer: boolean): void;
}) {
  const { nodes } = layoutSkills(skills);
  return (
    <ol aria-label="Skill map" className="py-4 pl-7">
      {nodes.map(({ data: { skill } }, index) => (
        <li key={skill.id} className="relative pb-11 last:pb-0">
          {index < nodes.length - 1 && (
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-6 -bottom-2 left-6 w-0.5",
                skill.status === "done" ? "bg-accent" : "bg-field",
              )}
            />
          )}
          <SkillButton
            skill={skill}
            selected={skill.id === selectedId}
            onSelect={onSelect}
            className="relative w-full gap-10 text-left"
          />
        </li>
      ))}
    </ol>
  );
}
