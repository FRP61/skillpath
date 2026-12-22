import { expect, it } from "vitest";
import {
  CIRCLE_CENTER_Y,
  COLUMN_MIN,
  NODE_WIDTH,
  centerNode,
  clampPan,
  columnWidth,
  layoutSkills,
  revealNode,
  type RoadmapSkill,
} from "./roadmap-layout";
function skill(id: string, ...requires: string[]): RoadmapSkill {
  return {
    id,
    name: id,
    description: id,
    status: "open",
    requires,
    practice_done: false,
  };
}
const graph = [skill("a"), skill("b", "a"), skill("c"), skill("d", "a", "b")];
it("layoutSkills puts a skill one column right of its deepest requirement", () => {
  const { nodes } = layoutSkills(graph);
  const [a, b, c, d] = ["a", "b", "c", "d"].map(
    (id) => nodes.find((n) => n.id === id)?.position,
  );
  if (!a || !b || !c || !d) throw new Error("Missing skill");
  expect(b.x).toBeGreaterThan(a.x);
  expect(d.x - b.x).toBe(b.x - a.x);
  expect(c.x).toBe(a.x);
  expect(c.y).toBeGreaterThan(a.y);
});
it("layoutSkills creates one edge per requires entry", () => {
  expect(layoutSkills(graph).edges.map((e) => [e.source, e.target])).toEqual([
    ["a", "b"],
    ["a", "d"],
    ["b", "d"],
  ]);
});
it("breaks cycles", () => {
  const result = layoutSkills([skill("a", "b"), skill("b", "a")]);
  expect(result.nodes).toHaveLength(2);
  expect(result.edges).toHaveLength(1);
});

it.each(["missing", "a"])(
  "ignores missing or self requirement %s without shifting columns",
  (id) => {
    const { nodes, edges } = layoutSkills([skill("a", id)]);
    expect(edges).toEqual([]);
    expect(nodes[0]?.position).toEqual({ x: 0, y: 0 });
  },
);
it("creates only one edge for repeated requirements", () => {
  expect(layoutSkills([skill("a"), skill("b", "a", "a")]).edges).toMatchObject([
    { source: "a", target: "b" },
  ]);
});
it("keeps only the first skill for each id", () => {
  const { nodes, edges } = layoutSkills([
    skill("a"),
    skill("b"),
    { ...skill("a", "b"), name: "Duplicate" },
  ]);
  expect(nodes.map((n) => n.data.skill.name)).toEqual(["a", "b"]);
  expect(edges).toEqual([]);
});
it("preserves input order within a column", () => {
  const { nodes } = layoutSkills([
    skill("z", "a"),
    skill("a"),
    skill("c", "a"),
    skill("b", "a"),
  ]);
  const column = nodes
    .filter((n) => n.position.x > 0)
    .sort((a, b) => a.position.y - b.position.y);
  expect(column.map((n) => n.id)).toEqual(["z", "c", "b"]);
  expect(new Set(column.map((n) => n.position.x)).size).toBe(1);
  expect(new Set(column.map((n) => n.position.y)).size).toBe(3);
});

it("centers shorter columns against the tallest one", () => {
  const { nodes, rows, columns } = layoutSkills([
    skill("a"),
    skill("b"),
    skill("c", "a", "b"),
    skill("d", "c"),
    skill("e", "c"),
    skill("f", "c"),
  ]);
  const y = Object.fromEntries(nodes.map((n) => [n.id, n.position.y]));
  expect([columns, rows]).toEqual([3, 3]);
  expect(y.c).toBe(y.e);
  expect((y.a! + y.b!) / 2).toBe(y.c);
  expect(Math.min(...Object.values(y))).toBe(0);
});
it("marks an edge as done only when its source skill is done", () => {
  const { edges } = layoutSkills([
    { ...skill("a"), status: "done" },
    skill("b", "a"),
    skill("c", "b"),
  ]);
  expect(edges.map((e) => e.data?.done)).toEqual([true, false]);
});
it("gives nodes a size and a circle center inside it before they are measured", () => {
  const [node] = layoutSkills([skill("a")]).nodes;
  expect(node?.width).toBe(NODE_WIDTH);
  expect(CIRCLE_CENTER_Y).toBeLessThan(node!.height! / 2);
});
it("handles an empty map", () => {
  expect(layoutSkills([])).toEqual({
    nodes: [],
    edges: [],
    columns: 0,
    rows: 0,
  });
});

it("spreads columns over the free width within limits", () => {
  const fits = columnWidth(6, 1104);
  expect(fits * 5 + NODE_WIDTH).toBeLessThanOrEqual(1104);
  expect(fits).toBeGreaterThan(COLUMN_MIN);
  expect(columnWidth(11, 1104)).toBe(COLUMN_MIN);
  expect(columnWidth(2, 1104)).toBeLessThan(300);
  expect(columnWidth(1, 0)).toBe(COLUMN_MIN);
});
it("never pans past the ends of the map", () => {
  expect(clampPan(50, 600, 2000)).toBe(0);
  expect(clampPan(-5000, 600, 2000)).toBe(-1400);
  expect(clampPan(-100, 600, 400)).toBe(0);
});
it("centers a node in the visible part", () => {
  expect(centerNode(1000, 600)).toBe(300 - 1000 - NODE_WIDTH / 2);
});
it("reveals a node with its neighbour and leaves a visible one alone", () => {
  const step = COLUMN_MIN;
  expect(revealNode(0, step, 600, step)).toBe(0);
  // Right neighbour ends at the right edge, left neighbour starts at the left edge.
  expect(revealNode(0, step * 4, 600, step)).toBe(600 - step * 5 - NODE_WIDTH);
  expect(revealNode(-step * 4, step * 3, 600, step)).toBe(-step * 2);
});

it("routes a direct dependency above an intervening skill", () => {
  const { edges, nodes } = layoutSkills([
    skill("a"),
    skill("b", "a"),
    skill("c", "a", "b"),
  ]);
  expect(edges.find((e) => e.source === "a" && e.target === "c")?.type).toBe(
    "bypass",
  );
  expect(nodes[1]!.position.y).toBeGreaterThan(8);
});
