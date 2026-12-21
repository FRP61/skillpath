import type { Node, Edge } from "@xyflow/react";
import type { components } from "@/api/schema";
export type RoadmapSkill = components["schemas"]["RoadmapSkillDTO"];
export type SkillFlowNode = Node<{ skill: RoadmapSkill }, "skill">;
export function layoutSkills(skills: RoadmapSkill[]) {
  const byId = new Map<string, RoadmapSkill>();
  for (const skill of skills) {
    if (!byId.has(skill.id)) byId.set(skill.id, skill);
  }
  const depths = new Map<string, number>();
  const visiting = new Set<string>();
  const edges: Edge[] = [];
  function depth(skill: RoadmapSkill): number {
    const cached = depths.get(skill.id);
    if (cached !== undefined) return cached;
    visiting.add(skill.id);
    let column = 0;
    for (const source of new Set(skill.requires)) {
      const parent = byId.get(source);
      // A dependency on the active path would close a cycle.
      if (!parent || visiting.has(source)) continue;
      column = Math.max(column, depth(parent) + 1);
      edges.push({ id: String(edges.length), source, target: skill.id });
    }
    visiting.delete(skill.id);
    depths.set(skill.id, column);
    return column;
  }
  const rows: number[] = [];
  const nodes = [...byId.values()].map<SkillFlowNode>((skill) => {
    const column = depth(skill);
    const row = rows[column] ?? 0;
    rows[column] = row + 1;
    return {
      id: skill.id,
      type: "skill",
      data: { skill },
      position: { x: column * 300, y: row * 148 },
    };
  });
  return { nodes, edges };
}
