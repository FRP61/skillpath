import type { RoadmapSkill } from "@/lib/roadmap-layout";

export function initialSkill(skills: RoadmapSkill[]) {
  return skills.find((skill) => skill.status === "open") ?? skills[0];
}

const list = new Intl.ListFormat("en");

/** Says which direct requirements of a locked skill are still unfinished. */
export function unlockHint(skill: RoadmapSkill, skills: RoadmapSkill[]) {
  const names = skills
    .filter(
      (s) =>
        s.id !== skill.id &&
        s.status !== "done" &&
        skill.requires.includes(s.id),
    )
    .map((s) => s.name);
  return names.length
    ? `Finish ${list.format(names)} first`
    : "Finish the earlier skills first";
}
