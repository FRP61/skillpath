import type { Node, Edge } from "@xyflow/react";
import type { components } from "@/api/schema";
export type RoadmapSkill = components["schemas"]["RoadmapSkillDTO"];
export type SkillFlowNode = Node<{ skill: RoadmapSkill }, "skill">;
export type SkillFlowEdge = Edge<{ done: boolean }>;

// One node is a circle with up to three lines of text under it, in px.
export const NODE_WIDTH = 168;
export const NODE_HEIGHT = 160;
/** Edges meet the node here: the middle of the circle, not of the whole node. */
export const CIRCLE_CENTER_Y = 40;
export const ROW_HEIGHT = 176;
export const COLUMN_MIN = 184;
const COLUMN_MAX = 264;

/** Uses the free width for longer edges; a map that still does not fit is panned, never shrunk. */
export function columnWidth(columns: number, width: number) {
  if (columns < 2) return COLUMN_MIN;
  const even = Math.floor((width - NODE_WIDTH) / (columns - 1));
  return Math.min(COLUMN_MAX, Math.max(COLUMN_MIN, even));
}

/** Keeps the horizontal offset of the map inside its ends. */
export function clampPan(x: number, width: number, mapWidth: number) {
  return Math.min(0, Math.max(x, width - mapWidth));
}

export function centerNode(nodeX: number, width: number) {
  return width / 2 - nodeX - NODE_WIDTH / 2;
}

/** Moves the map only if the node is cut off, and then shows its neighbour too. */
export function revealNode(
  x: number,
  nodeX: number,
  width: number,
  column: number,
) {
  if (nodeX + x < 0) return column - nodeX;
  if (nodeX + x + NODE_WIDTH > width)
    return width - nodeX - column - NODE_WIDTH;
  return x;
}

export function layoutSkills(skills: RoadmapSkill[], column = COLUMN_MIN) {
  const byId = new Map<string, RoadmapSkill>();
  for (const skill of skills) {
    if (!byId.has(skill.id)) byId.set(skill.id, skill);
  }
  const depths = new Map<string, number>();
  const visiting = new Set<string>();
  const edges: SkillFlowEdge[] = [];
  function depth(skill: RoadmapSkill): number {
    const cached = depths.get(skill.id);
    if (cached !== undefined) return cached;
    visiting.add(skill.id);
    let level = 0;
    for (const source of new Set(skill.requires)) {
      const parent = byId.get(source);
      // A dependency on the active path would close a cycle.
      if (!parent || visiting.has(source)) continue;
      level = Math.max(level, depth(parent) + 1);
      edges.push({
        id: String(edges.length),
        source,
        target: skill.id,
        data: { done: parent.status === "done" },
      });
    }
    visiting.delete(skill.id);
    depths.set(skill.id, level);
    return level;
  }
  const levels: RoadmapSkill[][] = [];
  for (const skill of byId.values()) (levels[depth(skill)] ??= []).push(skill);
  const rows = Math.max(0, ...levels.map((level) => level.length));
  const nodes = levels.flatMap((level, index) =>
    level.map<SkillFlowNode>((skill, row) => ({
      id: skill.id,
      type: "skill",
      data: { skill },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      position: {
        x: index * column,
        // Shorter columns are centered against the tallest one.
        y: ((rows - level.length) / 2 + row) * ROW_HEIGHT,
      },
    })),
  );
  // Reserve a lane above the circles for dependencies that skip columns.
  for (const edge of edges) {
    if (depths.get(edge.target)! - depths.get(edge.source)! > 1)
      edge.type = "bypass";
  }
  if (edges.some((edge) => edge.type === "bypass")) {
    for (const node of nodes) node.position.y += ROW_HEIGHT - NODE_HEIGHT;
  }
  return { nodes, edges, columns: levels.length, rows };
}
