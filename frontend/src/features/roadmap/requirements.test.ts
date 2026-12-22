import { expect, it } from "vitest";
import type { RoadmapSkill } from "@/lib/roadmap-layout";
import { initialSkill, unlockHint } from "./requirements";

function skill(
  id: string,
  status: RoadmapSkill["status"],
  ...requires: string[]
): RoadmapSkill {
  return {
    id,
    name: id.toUpperCase(),
    description: "",
    status,
    requires,
    practice_done: false,
  };
}

it("starts on the first open skill, then the first one, then nothing", () => {
  const done = skill("a", "done");
  const open = skill("b", "open");
  expect(initialSkill([done, open, skill("c", "open")])).toBe(open);
  expect(initialSkill([done, skill("b", "locked")])).toBe(done);
  expect(initialSkill([])).toBeUndefined();
});
it("names each unfinished requirement once", () => {
  const target = skill("d", "locked", "a", "b", "c", "b");
  const skills = [
    skill("a", "done"),
    skill("b", "open"),
    skill("c", "locked"),
    target,
  ];
  expect(unlockHint(target, skills)).toBe("Finish B and C first");
});
it("falls back to a general hint when the requirements are unknown", () => {
  const target = skill("a", "locked", "missing", "a");
  expect(unlockHint(target, [target])).toBe("Finish the earlier skills first");
});
